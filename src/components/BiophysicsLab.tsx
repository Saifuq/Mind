import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MathText } from './MathText';
import { PlotlyChart } from './PlotlyChart';
import { Pod } from '../types';
import {
  GrayScott2D,
  simulateHodgkinHuxley,
  TURING_PRESETS,
} from '../utils/biophysicsSim';

interface BiophysicsLabProps {
  darkMode: boolean;
}

export const BiophysicsLab: React.FC<BiophysicsLabProps> = ({ darkMode }) => {
  const [subTab, setSubTab] = useState<'neuron' | 'turing'>('neuron');

  // Hodgkin-Huxley controls
  const [iStim, setIStim] = useState(11.0);
  const [gNaScale, setGNaScale] = useState(1.0);
  const [gKScale, setGKScale] = useState(1.0);

  // Turing morphogenesis controls
  const [feedF, setFeedF] = useState(TURING_PRESETS[0].F);
  const [killK, setKillK] = useState(TURING_PRESETS[0].k);
  const [gsRunning, setGsRunning] = useState(true);

  const gsRef = useRef<GrayScott2D>(new GrayScott2D(68));
  const gsCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const gsOffscreenRef = useRef<HTMLCanvasElement | null>(null);
  const ptrRef = useRef(false);

  const hh = useMemo(
    () => simulateHodgkinHuxley(iStim, 8, 55, gNaScale, gKScale),
    [gKScale, gNaScale, iStim],
  );

  useEffect(() => {
    // Pre-evolve morphogen pattern on mount so Turing canvas renders lush stripes right away
    gsRef.current.step(TURING_PRESETS[0].F, TURING_PRESETS[0].k, 160);
  }, []);

  const drawTuring = useCallback(() => {
    const canvas = gsCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const gs = gsRef.current;
    const n = gs.n;
    const img = ctx.createImageData(n, n);
    const data = img.data;
    for (let i = 0; i < n * n; i++) {
      const v = Math.max(0, Math.min(1, gs.v[i] * 2.2));
      const pIdx = i * 4;
      if (darkMode) {
        data[pIdx] = Math.round(12 + v * 45);
        data[pIdx + 1] = Math.round(18 + v * 215);
        data[pIdx + 2] = Math.round(32 + v * 170);
      } else {
        data[pIdx] = Math.round(248 - v * 215);
        data[pIdx + 1] = Math.round(250 - v * 75);
        data[pIdx + 2] = Math.round(245 - v * 115);
      }
      data[pIdx + 3] = 255;
    }
    if (!gsOffscreenRef.current) gsOffscreenRef.current = document.createElement('canvas');
    const off = gsOffscreenRef.current;
    if (off.width !== n || off.height !== n) {
      off.width = n;
      off.height = n;
    }
    const octx = off.getContext('2d');
    if (octx) {
      octx.putImageData(img, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(off, 0, 0, canvas.width, canvas.height);
    }
  }, [darkMode]);

  useEffect(() => {
    if (subTab !== 'turing') return;
    let raf = 0;
    const tick = () => {
      if (gsRunning) {
        gsRef.current.step(feedF, killK, 5);
      }
      drawTuring();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [drawTuring, feedF, gsRunning, killK, subTab]);

  const voltagePod: Pod = useMemo(
    () => ({
      id: 'hh-voltage',
      title: 'Action Potential Membrane Voltage V(t) (mV)',
      type: 'plotly',
      plot_kind: '2d',
      data: [
        {
          type: 'scatter',
          mode: 'lines',
          name: 'V(t) (mV)',
          x: hh.t,
          y: hh.V,
          line: { color: '#ef4444', width: 2.5 },
        },
      ],
      layout: {
        height: 295,
        margin: { l: 48, r: 18, t: 22, b: 36 },
        xaxis: { title: 'Time (ms)' },
        yaxis: { title: 'Membrane Voltage (mV)', range: [-85, 50] },
      },
    }),
    [hh],
  );

  const gatingPod: Pod = useMemo(
    () => ({
      id: 'hh-gating',
      title: 'Ion Channel Activation & Inactivation Probabilities (m, h, n)',
      type: 'plotly',
      plot_kind: '2d',
      data: [
        { type: 'scatter', mode: 'lines', name: 'm (Na+ act)', x: hh.t, y: hh.m, line: { color: '#f59e0b', width: 2.1 } },
        { type: 'scatter', mode: 'lines', name: 'h (Na+ inact)', x: hh.t, y: hh.h, line: { color: '#06b6d4', width: 2.1 } },
        { type: 'scatter', mode: 'lines', name: 'n (K+ act)', x: hh.t, y: hh.n, line: { color: '#8b5cf6', width: 2.1 } },
      ],
      layout: {
        height: 255,
        margin: { l: 48, r: 18, t: 22, b: 36 },
        xaxis: { title: 'Time (ms)' },
        yaxis: { title: 'Open Probability', range: [0, 1.05] },
      },
    }),
    [hh],
  );

  return (
    <section className="topic-page" style={{ animation: 'fadeIn 0.25s ease' }}>
      <div className="topic-hero-banner" style={{ borderLeft: '4px solid #10b981' }}>
        <div>
          <span className="topic-category-label" style={{ color: '#10b981' }}>
            Computational Neuroscience &amp; Reaction-Diffusion Biology
          </span>
          <h1 className="topic-title-main">Biophysics: Spiking Neuron &amp; Turing Morphogenesis</h1>
          <p className="topic-subtitle-text">
            Trigger Hodgkin-Huxley ion-channel action potential trains via injected synaptic currents, or grow living Gray-Scott reaction-diffusion coral, stripes, and mitosis spots.
          </p>
        </div>
        <div className="topic-header-actions" style={{ display: 'flex', gap: '8px' }}>
          <button type="button" className={`filter-pill ${subTab === 'neuron' ? 'active' : ''}`} onClick={() => setSubTab('neuron')}>
            Hodgkin-Huxley Neuron
          </button>
          <button type="button" className={`filter-pill ${subTab === 'turing' ? 'active' : ''}`} onClick={() => setSubTab('turing')}>
            Gray-Scott Morphogenesis
          </button>
        </div>
      </div>

      {subTab === 'neuron' ? (
        <div className="frontier-two-col">
          <div className="pod-card" style={{ padding: '16px' }}>
            <h3 style={{ marginTop: 0, marginBottom: '10px', fontSize: '0.98rem' }}>Ion Channel Conductance &amp; Stimulus Controls</h3>
            <MathText
              latex="C_m \frac{dV}{dt} = I_{\text{ext}} - \bar{g}_{\text{Na}} m^3 h (V - E_{\text{Na}}) - \bar{g}_{\text{K}} n^4 (V - E_{\text{K}}) - g_L(V - E_L)"
              displayMode
            />

            <div style={{ display: 'grid', gap: '10px', marginTop: '12px' }}>
              <label style={{ fontSize: '0.84rem' }}>
                Injected Current I_ext (Rheobase ~ 6.5 μA/cm²): <strong>{iStim.toFixed(1)} μA/cm²</strong>
                <input type="range" min={0} max={25} step={0.5} value={iStim} onChange={(e) => setIStim(Number(e.target.value))} style={{ width: '100%' }} />
              </label>
              <label style={{ fontSize: '0.84rem' }}>
                Sodium Channel Scaling (g_Na / TTX block): <strong>{(gNaScale * 100).toFixed(0)}%</strong>
                <input type="range" min={0.1} max={1.5} step={0.05} value={gNaScale} onChange={(e) => setGNaScale(Number(e.target.value))} style={{ width: '100%' }} />
              </label>
              <label style={{ fontSize: '0.84rem' }}>
                Potassium Channel Scaling (g_K / TEA block): <strong>{(gKScale * 100).toFixed(0)}%</strong>
                <input type="range" min={0.2} max={1.6} step={0.05} value={gKScale} onChange={(e) => setGKScale(Number(e.target.value))} style={{ width: '100%' }} />
              </label>
            </div>

            <div className="kpi-grid-3" style={{ marginTop: '12px' }}>
              <div className="kpi-chip"><span>Action Spikes</span><strong>{hh.spikeCount}</strong></div>
              <div className="kpi-chip"><span>Firing Rate</span><strong>{hh.firingHz} Hz</strong></div>
              <div className="kpi-chip"><span>Peak Voltage</span><strong>{hh.peakMv} mV</strong></div>
            </div>

            <div style={{ marginTop: '14px' }}>
              <PlotlyChart pod={gatingPod} darkMode={darkMode} />
            </div>
          </div>

          <div className="pod-card" style={{ padding: '16px' }}>
            <PlotlyChart pod={voltagePod} darkMode={darkMode} />
          </div>
        </div>
      ) : (
        <div className="frontier-two-col">
          <div className="canvas-stage-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', flexWrap: 'wrap', gap: '8px' }}>
              <strong>2D Chemical Morphogenesis Canvas (Click to Seed Catalyst V)</strong>
              <div style={{ display: 'flex', gap: '6px' }}>
                <button type="button" className="btn-secondary-sm" onClick={() => setGsRunning((r) => !r)}>
                  {gsRunning ? 'Pause Growth' : 'Resume Growth'}
                </button>
                <button type="button" className="btn-secondary-sm" onClick={() => { gsRef.current.reset(); gsRef.current.step(feedF, killK, 140); }}>
                  Reseed &amp; Grow
                </button>
              </div>
            </div>

            <canvas
              ref={gsCanvasRef}
              width={480}
              height={360}
              onPointerDown={(e) => {
                ptrRef.current = true;
                const rect = e.currentTarget.getBoundingClientRect();
                const gx = Math.round(((e.clientX - rect.left) / rect.width) * (gsRef.current.n - 1));
                const gy = Math.round(((e.clientY - rect.top) / rect.height) * (gsRef.current.n - 1));
                gsRef.current.seedDisk(gx, gy, 4);
              }}
              onPointerMove={(e) => {
                if (!ptrRef.current) return;
                const rect = e.currentTarget.getBoundingClientRect();
                const gx = Math.round(((e.clientX - rect.left) / rect.width) * (gsRef.current.n - 1));
                const gy = Math.round(((e.clientY - rect.top) / rect.height) * (gsRef.current.n - 1));
                gsRef.current.seedDisk(gx, gy, 3);
              }}
              onPointerUp={() => { ptrRef.current = false; }}
              onPointerLeave={() => { ptrRef.current = false; }}
              style={{ width: '100%', height: 'auto', borderRadius: '10px', border: '1px solid var(--border)', cursor: 'crosshair', touchAction: 'none' }}
            />
          </div>

          <div className="pod-card" style={{ padding: '16px' }}>
            <h3 style={{ marginTop: 0, marginBottom: '10px', fontSize: '0.98rem' }}>Morphogenesis Presets &amp; Kinetic Rates</h3>
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '12px' }}>
              {TURING_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={`filter-pill ${Math.abs(feedF - p.F) < 1e-4 && Math.abs(killK - p.k) < 1e-4 ? 'active' : ''}`}
                  onClick={() => {
                    setFeedF(p.F);
                    setKillK(p.k);
                    gsRef.current.reset();
                    gsRef.current.step(p.F, p.k, 160);
                  }}
                >
                  {p.name}
                </button>
              ))}
            </div>

            <MathText
              latex="\frac{\partial u}{\partial t} = D_u \nabla^2 u - u v^2 + F(1 - u), \qquad \frac{\partial v}{\partial t} = D_v \nabla^2 v + u v^2 - (F + k)v"
              displayMode
            />

            <div style={{ display: 'grid', gap: '10px', marginTop: '12px' }}>
              <label style={{ fontSize: '0.84rem' }}>
                Morphogen Feed Rate F: <strong>{feedF.toFixed(4)}</strong>
                <input type="range" min={0.014} max={0.075} step={0.0005} value={feedF} onChange={(e) => setFeedF(Number(e.target.value))} style={{ width: '100%' }} />
              </label>
              <label style={{ fontSize: '0.84rem' }}>
                Degradation Kill Rate k: <strong>{killK.toFixed(4)}</strong>
                <input type="range" min={0.045} max={0.070} step={0.0005} value={killK} onChange={(e) => setKillK(Number(e.target.value))} style={{ width: '100%' }} />
              </label>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
