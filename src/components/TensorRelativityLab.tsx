import React, { useCallback, useEffect, useRef, useState } from 'react';
import { MathText } from './MathText';

interface TensorRelativityLabProps {
  darkMode: boolean;
}

interface MetricPreset {
  id: string;
  name: string;
  coords: string[];
  metric: string[][];
  description: string;
}

interface TensorAnalysis {
  coords: string[];
  metric_latex: string;
  inverse_metric_latex: string;
  det_latex: string;
  christoffel: { symbol: string; latex: string }[];
  riemann: { symbol: string; latex: string }[];
  ricci_tensor_latex: string;
  ricci_scalar: string;
  ricci_scalar_latex: string;
  einstein_tensor_latex: string;
}

const LOCAL_PRESETS: MetricPreset[] = [
  {
    id: 'sphere',
    name: '2-Sphere (R = 1)',
    coords: ['theta', 'phi'],
    metric: [['1', '0'], ['0', 'sin(theta)**2']],
    description: 'Constant positive Gaussian curvature K = +1. Nearby parallel geodesics converge at poles.',
  },
  {
    id: 'hyperbolic',
    name: 'Poincaré Hyperbolic Plane',
    coords: ['x', 'y'],
    metric: [['1/(y**2)', '0'], ['0', '1/(y**2)']],
    description: 'Constant negative curvature R = -2. Geodesics are circular arcs orthogonal to y = 0 that diverge.',
  },
  {
    id: 'torus',
    name: '2D Torus (R=2, a=1)',
    coords: ['theta', 'phi'],
    metric: [['1', '0'], ['0', '(2 + cos(theta))**2']],
    description: 'Variable curvature: positive outer equator, flat rims, negative inner throat.',
  },
  {
    id: 'schwarzschild_eq',
    name: 'Schwarzschild Spacetime (M=1)',
    coords: ['t', 'r', 'phi'],
    metric: [['-(1 - 2/r)', '0', '0'], ['0', '1/(1 - 2/r)', '0'], ['0', '0', 'r**2']],
    description: 'Static black hole vacuum solution (Ricci-flat R_μν = 0) with strong gravitational light bending.',
  },
  {
    id: 'flrw',
    name: 'FLRW Cosmology (a=t)',
    coords: ['t', 'x', 'y'],
    metric: [['-1', '0', '0'], ['0', 't**2', '0'], ['0', '0', 't**2']],
    description: 'Expanding homogeneous flat universe metric producing non-zero Einstein tensor G_μν.',
  },
];

export const TensorRelativityLab: React.FC<TensorRelativityLabProps> = ({ darkMode }) => {
  const [selectedId, setSelectedId] = useState('schwarzschild_eq');
  const [coordsText, setCoordsText] = useState('t, r, phi');
  const [metricGrid, setMetricGrid] = useState<string[][]>(LOCAL_PRESETS[3].metric);
  const [analysis, setAnalysis] = useState<TensorAnalysis | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Interactive geodesic ray-tracer parameters
  const [geodesicMode, setGeodesicMode] = useState<'schwarzschild' | 'sphere' | 'hyperbolic'>('schwarzschild');
  const [impactParam, setImpactParam] = useState(5.4);
  const geoCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const runAnalysis = useCallback(async (coords: string[], metric: string[][]) => {
    setLoading(true);
    setError(null);
    try {
      const resp = await fetch('/api/tensor/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ coords, metric }),
      });
      const json = await resp.json();
      if (!resp.ok) {
        setError(json.error || 'Symbolic tensor computation failed.');
      } else {
        setAnalysis(json as TensorAnalysis);
      }
    } catch {
      setError('SymPy tensor service offline.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    runAnalysis(LOCAL_PRESETS[3].coords, LOCAL_PRESETS[3].metric);
  }, [runAnalysis]);

  const selectPreset = (p: MetricPreset) => {
    setSelectedId(p.id);
    setCoordsText(p.coords.join(', '));
    setMetricGrid(p.metric.map((r) => [...r]));
    if (p.id === 'sphere') setGeodesicMode('sphere');
    else if (p.id === 'hyperbolic') setGeodesicMode('hyperbolic');
    else if (p.id === 'schwarzschild_eq') setGeodesicMode('schwarzschild');
    runAnalysis(p.coords, p.metric);
  };

  const handleCellEdit = (rIdx: number, cIdx: number, val: string) => {
    setMetricGrid((prev) =>
      prev.map((row, i) => row.map((cell, j) => (i === rIdx && j === cIdx ? val : cell))),
    );
  };

  const handleCoordsChange = (txt: string) => {
    setCoordsText(txt);
    const parsed = txt.split(',').map((s) => s.trim()).filter(Boolean);
    if (parsed.length >= 2 && parsed.length <= 4 && parsed.length !== metricGrid.length) {
      const n = parsed.length;
      setMetricGrid(
        Array.from({ length: n }, (_, i) =>
          Array.from({ length: n }, (__, j) => (i === j ? '1' : '0')),
        ),
      );
    }
  };

  // Draw Curved-Space Geodesic Ray Tracer
  useEffect(() => {
    const canvas = geoCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = darkMode ? '#090d16' : '#f8fafc';
    ctx.fillRect(0, 0, W, H);

    if (geodesicMode === 'schwarzschild') {
      // Relativistic null geodesics u'' + u = 3 M u^2 (M = 1, r_s = 2, photon sphere = 3)
      const cx = W * 0.54;
      const cy = H * 0.5;
      const scale = 16; // pixels per geometric unit M
      const M = 1;

      // Glow accretion/photon sphere (r = 3M) & Event Horizon (r = 2M)
      ctx.beginPath();
      ctx.arc(cx, cy, 3 * scale, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.55)';
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.beginPath();
      ctx.arc(cx, cy, 2 * scale, 0, Math.PI * 2);
      ctx.fillStyle = '#020617';
      ctx.fill();
      ctx.strokeStyle = '#f97316';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Fan of parallel photons + highlighted user impact parameter b
      const impacts = [2.4, 3.8, 4.9, 5.196, 6.2, 8.0, -4.5, -6.8, impactParam];
      for (const b of impacts) {
        if (Math.abs(b) < 0.2) continue;
        const isPrimary = Math.abs(b - impactParam) < 1e-4;
        const rStart = 18;
        let phi = Math.PI - Math.asin(Math.min(0.95, Math.abs(b) / rStart));
        const sign = b >= 0 ? -1 : 1;
        let u = 1 / rStart;
        // du/dphi ~ -cos(phi) / b initially
        let dudphi = Math.sqrt(Math.max(0, 1 / (b * b) - u * u * (1 - 2 * M * u)));
        const dPhi = 0.025;

        ctx.beginPath();
        for (let step = 0; step < 340; step++) {
          const r = Math.min(26, 1 / Math.max(1e-4, u));
          const px = cx + r * Math.cos(phi * (b >= 0 ? 1 : -1)) * scale;
          const py = cy + r * Math.sin(phi * (b >= 0 ? 1 : -1)) * scale;
          if (step === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);

          if (r <= 2.02 || (step > 20 && r > 22)) break;

          // RK4 for d^2 u / dphi^2 = 3 M u^2 - u
          const f = (uu: number) => 3 * M * uu * uu - uu;
          const k1u = dudphi;
          const k1v = f(u);
          const k2u = dudphi + 0.5 * dPhi * k1v;
          const k2v = f(u + 0.5 * dPhi * k1u);
          const k3u = dudphi + 0.5 * dPhi * k2v;
          const k3v = f(u + 0.5 * dPhi * k2u);
          const k4u = dudphi + dPhi * k3v;
          const k4v = f(u + dPhi * k3u);

          u += (dPhi / 6) * (k1u + 2 * k2u + 2 * k3u + k4u);
          dudphi += (dPhi / 6) * (k1v + 2 * k2v + 2 * k3v + k4v);
          phi += sign * dPhi;
        }
        ctx.strokeStyle = isPrimary
          ? '#38bdf8'
          : darkMode
            ? 'rgba(248, 250, 252, 0.35)'
            : 'rgba(15, 23, 42, 0.28)';
        ctx.lineWidth = isPrimary ? 2.8 : 1.3;
        ctx.stroke();
      }

      ctx.fillStyle = darkMode ? '#cbd5e1' : '#334155';
      ctx.font = '11px Inter, sans-serif';
      ctx.fillText(`Schwarzschild Shadow (r_s = 2M, Photon Sphere = 3M) | Critical b_c ≈ 5.196M | Highlighted b = ${impactParam.toFixed(2)}M`, 12, H - 12);
    } else if (geodesicMode === 'sphere') {
      // Spherical metric geodesics: converge from theta = 0.25 to antipode!
      const cx = W * 0.5;
      const cy = H * 0.5;
      const R = Math.min(W, H) * 0.4;

      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.strokeStyle = darkMode ? 'rgba(148,163,184,0.45)' : 'rgba(100,116,139,0.5)';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Orthographic projection of initially diverging great-circle geodesics from north pole neighborhood
      const phiOffsets = [0.2, 0.45, 0.7, 0.95, 1.2, 1.5, 1.85, 2.2];
      for (const phi0 of phiOffsets) {
        let th = 0.25;
        let ph = phi0;
        let dth = 0.032;
        let dph = 0.015;
        ctx.beginPath();
        let started = false;
        for (let step = 0; step < 190; step++) {
          const x3 = Math.sin(th) * Math.cos(ph);
          const y3 = Math.cos(th);
          const z3 = Math.sin(th) * Math.sin(ph);
          if (z3 >= -0.05) {
            const px = cx + x3 * R;
            const py = cy - y3 * R;
            if (!started) {
              ctx.moveTo(px, py);
              started = true;
            } else {
              ctx.lineTo(px, py);
            }
          } else {
            started = false;
          }
          // Geodesic equations on S^2
          const sinT = Math.sin(th);
          const cosT = Math.cos(th);
          const ddth = sinT * cosT * dph * dph;
          const ddph = -2 * (cosT / Math.max(0.05, Math.abs(sinT))) * dth * dph;
          dth += ddth;
          dph += ddph;
          th += dth;
          ph += dph;
        }
        ctx.strokeStyle = Math.abs(phi0 - 0.7) < 0.05 ? '#f59e0b' : '#38bdf8';
        ctx.lineWidth = Math.abs(phi0 - 0.7) < 0.05 ? 2.6 : 1.5;
        ctx.stroke();
      }
      ctx.fillStyle = darkMode ? '#cbd5e1' : '#334155';
      ctx.font = '11px Inter, sans-serif';
      ctx.fillText('Positive Curvature (K = +1): Parallel great-circle geodesics re-converge!', 12, H - 12);
    } else {
      // Poincare Upper Half-Plane geodesics: x'' = 2 x' y' / y, y'' = (y'^2 - x'^2) / y
      ctx.strokeStyle = darkMode ? 'rgba(248, 250, 252, 0.45)' : 'rgba(15, 23, 42, 0.45)';
      ctx.beginPath();
      ctx.moveTo(0, H - 28);
      ctx.lineTo(W, H - 28);
      ctx.stroke();

      const angles = [-0.6, -0.35, -0.15, 0.15, 0.35, 0.6];
      for (const vx0 of angles) {
        let x = 0;
        let y = 1.6;
        let vx = vx0;
        let vy = Math.sqrt(Math.max(0.05, 1 - vx0 * vx0));
        const dt = 0.03;
        ctx.beginPath();
        for (let s = 0; s < 220; s++) {
          const px = W * 0.5 + x * 62;
          const py = H - 28 - y * 48;
          if (s === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
          if (y < 0.08 || px < -20 || px > W + 20 || py < -20) break;
          const ax = (2 * vx * vy) / y;
          const ay = (vy * vy - vx * vx) / y;
          vx += ax * dt;
          vy += ay * dt;
          x += vx * dt;
          y += vy * dt;
        }
        ctx.strokeStyle = '#a855f7';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.fillStyle = darkMode ? '#cbd5e1' : '#334155';
      ctx.font = '11px Inter, sans-serif';
      ctx.fillText('Poincaré Upper Half-Plane (R = -2): Geodesics curve as orthogonal circles and diverge!', 12, H - 8);
    }
  }, [darkMode, geodesicMode, impactParam]);

  return (
    <section className="topic-page" style={{ animation: 'fadeIn 0.25s ease' }}>
      <div className="topic-hero-banner" style={{ borderLeft: '4px solid #f59e0b' }}>
        <div>
          <span className="topic-category-label" style={{ color: '#f59e0b' }}>
            Differential Geometry &amp; General Relativity
          </span>
          <h1 className="topic-title-main">Tensor Calculus &amp; Curved Spacetime Lab</h1>
          <p className="topic-subtitle-text">
            Edit any Riemannian or Lorentzian metric tensor g_μν and let SymPy derive exact Christoffel symbols Γ, Riemann curvature R, Ricci scalar, and Einstein tensor G_μν alongside a live Geodesic Ray Tracer.
          </p>
        </div>
        <div className="topic-header-actions" style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {LOCAL_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`filter-pill ${selectedId === p.id ? 'active' : ''}`}
              onClick={() => selectPreset(p)}
            >
              {p.name}
            </button>
          ))}
        </div>
      </div>

      <div className="frontier-two-col">
        {/* Metric Editor + SymPy Triggers */}
        <div className="pod-card" style={{ padding: '16px' }}>
          <h3 style={{ marginTop: 0, marginBottom: '10px', fontSize: '0.98rem' }}>Metric Tensor Editor g_μν</h3>
          <label style={{ fontSize: '0.84rem', display: 'block', marginBottom: '10px' }}>
            Coordinates (comma-separated, 2–4 dims):
            <input
              type="text"
              value={coordsText}
              onChange={(e) => handleCoordsChange(e.target.value)}
              style={{ width: '100%', marginTop: '4px', padding: '7px 10px', borderRadius: '8px', border: '1px solid var(--border)' }}
            />
          </label>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: `repeat(${metricGrid.length}, minmax(70px, 1fr))`,
              gap: '6px',
              marginBottom: '12px',
            }}
          >
            {metricGrid.map((row, i) =>
              row.map((cell, j) => (
                <input
                  key={`${i}-${j}`}
                  type="text"
                  value={cell}
                  onChange={(e) => handleCellEdit(i, j, e.target.value)}
                  style={{
                    padding: '6px 8px',
                    borderRadius: '6px',
                    border: '1px solid var(--border)',
                    fontFamily: 'monospace',
                    fontSize: '0.84rem',
                    textAlign: 'center',
                  }}
                />
              )),
            )}
          </div>

          <button
            type="button"
            className="btn-primary-sm"
            disabled={loading}
            onClick={() => {
              const coords = coordsText.split(',').map((s) => s.trim()).filter(Boolean);
              runAnalysis(coords, metricGrid);
            }}
            style={{
              width: '100%',
              padding: '9px 14px',
              borderRadius: '8px',
              border: 'none',
              background: '#f59e0b',
              color: '#0f172a',
              fontWeight: 700,
              cursor: loading ? 'wait' : 'pointer',
            }}
          >
            {loading ? 'Computing Exact Curvature Tensors...' : 'Compute Tensors in SymPy'}
          </button>

          {error && (
            <div style={{ marginTop: '10px', padding: '8px 10px', borderRadius: '8px', background: 'rgba(239,68,68,0.12)', color: '#ef4444', fontSize: '0.84rem' }}>
              {error}
            </div>
          )}
        </div>

        {/* Live Geodesic Ray Tracer */}
        <div className="canvas-stage-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', flexWrap: 'wrap', gap: '8px' }}>
            <strong>Curved-Space Geodesic Tracer</strong>
            <div style={{ display: 'flex', gap: '6px' }}>
              <button type="button" className={`filter-pill ${geodesicMode === 'schwarzschild' ? 'active' : ''}`} onClick={() => setGeodesicMode('schwarzschild')}>Black Hole Null Rays</button>
              <button type="button" className={`filter-pill ${geodesicMode === 'sphere' ? 'active' : ''}`} onClick={() => setGeodesicMode('sphere')}>2-Sphere (K&gt;0)</button>
              <button type="button" className={`filter-pill ${geodesicMode === 'hyperbolic' ? 'active' : ''}`} onClick={() => setGeodesicMode('hyperbolic')}>Hyperbolic (K&lt;0)</button>
            </div>
          </div>

          <canvas
            ref={geoCanvasRef}
            width={540}
            height={270}
            style={{ width: '100%', height: 'auto', borderRadius: '10px', border: '1px solid var(--border)' }}
          />

          {geodesicMode === 'schwarzschild' && (
            <label style={{ display: 'block', marginTop: '10px', fontSize: '0.84rem' }}>
              Photon Impact Parameter b / M: <strong>{impactParam.toFixed(2)} M</strong> (Capture inside b_c ≈ 5.20M)
              <input
                type="range"
                min={3.2}
                max={9.5}
                step={0.05}
                value={impactParam}
                onChange={(e) => setImpactParam(Number(e.target.value))}
                style={{ width: '100%' }}
              />
            </label>
          )}
        </div>
      </div>

      {/* Exact SymPy Tensor Results */}
      {analysis && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))', gap: '14px', marginTop: '16px' }}>
          <div className="pod-card" style={{ padding: '16px' }}>
            <h3 style={{ marginTop: 0, fontSize: '0.96rem', color: '#f59e0b' }}>Metric, Inverse &amp; Determinant</h3>
            <MathText latex={`g_{\\mu\\nu} = ${analysis.metric_latex}`} displayMode />
            <MathText latex={`g^{\\mu\\nu} = ${analysis.inverse_metric_latex}`} displayMode />
            <MathText latex={`\\det(g) = ${analysis.det_latex}`} displayMode />
          </div>

          <div className="pod-card" style={{ padding: '16px' }}>
            <h3 style={{ marginTop: 0, fontSize: '0.96rem', color: '#f59e0b' }}>Christoffel Connection Symbols Γ^λ_μν</h3>
            {analysis.christoffel.length === 0 ? (
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.86rem' }}>All Christoffel symbols vanish (flat coordinates).</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '230px', overflowY: 'auto' }}>
                {analysis.christoffel.map((c, idx) => (
                  <MathText key={idx} latex={c.latex} />
                ))}
              </div>
            )}
          </div>

          <div className="pod-card" style={{ padding: '16px' }}>
            <h3 style={{ marginTop: 0, fontSize: '0.96rem', color: '#f59e0b' }}>Ricci Curvature &amp; Einstein Tensor</h3>
            <div style={{ padding: '6px 10px', borderRadius: '8px', background: 'rgba(245,158,11,0.1)', marginBottom: '8px' }}>
              <MathText latex={`R = ${analysis.ricci_scalar_latex}`} displayMode />
            </div>
            <MathText latex={`R_{\\mu\\nu} = ${analysis.ricci_tensor_latex}`} displayMode />
            <MathText latex={`G_{\\mu\\nu} = ${analysis.einstein_tensor_latex}`} displayMode />
          </div>

          <div className="pod-card" style={{ padding: '16px' }}>
            <h3 style={{ marginTop: 0, fontSize: '0.96rem', color: '#f59e0b' }}>Non-Zero Riemann Components R^ρ_σμν</h3>
            {analysis.riemann.length === 0 ? (
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.86rem' }}>Riemann tensor is identically zero (intrinsically flat manifold).</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '230px', overflowY: 'auto' }}>
                {analysis.riemann.map((r, idx) => (
                  <MathText key={idx} latex={r.latex} />
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
