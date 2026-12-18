import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MathText } from './MathText';
import { PlotlyChart } from './PlotlyChart';
import { Pod } from '../types';
import {
  analyzeTransferFunction,
  CONTROL_PRESETS,
  SPlaneRoot,
} from '../utils/controlDsp';

interface ControlDspLabProps {
  darkMode: boolean;
}

type DragTarget = { kind: 'pole' | 'zero'; id: string } | null;

export const ControlDspLab: React.FC<ControlDspLabProps> = ({ darkMode }) => {
  const [poles, setPoles] = useState<SPlaneRoot[]>(CONTROL_PRESETS[0].poles);
  const [zeros, setZeros] = useState<SPlaneRoot[]>(CONTROL_PRESETS[0].zeros);
  const [activePreset, setActivePreset] = useState<string>(CONTROL_PRESETS[0].name);
  const [addMode, setAddMode] = useState<'move' | 'pole' | 'zero'>('move');
  const [viewChart, setViewChart] = useState<'step' | 'bode' | 'nyquist'>('step');

  // WebAudio Harmonic Synth + Biquad Filter state
  const [audioRunning, setAudioRunning] = useState(false);
  const [fundamentalHz, setFundamentalHz] = useState(146.83); // D3
  const [waveform, setWaveform] = useState<'sawtooth' | 'square' | 'triangle'>('sawtooth');
  const [filterType, setFilterType] = useState<BiquadFilterType>('lowpass');
  const [cutoffHz, setCutoffHz] = useState(820);
  const [qFactor, setQFactor] = useState(4.2);

  const sPlaneRef = useRef<HTMLCanvasElement | null>(null);
  const dragRef = useRef<DragTarget>(null);

  const scopeRef = useRef<HTMLCanvasElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const oscRef = useRef<OscillatorNode | null>(null);
  const filterRef = useRef<BiquadFilterNode | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);

  const analysis = useMemo(() => analyzeTransferFunction(poles, zeros), [poles, zeros]);

  const toCanvasXY = (re: number, im: number, W: number, H: number) => {
    // Region Re in [-6, 3], Im in [-5, 5]
    const x = ((re + 6) / 9) * W;
    const y = ((5 - im) / 10) * H;
    return { x, y };
  };

  const toSPlane = (x: number, y: number, W: number, H: number) => {
    const re = (x / W) * 9 - 6;
    const im = 5 - (y / H) * 10;
    return {
      re: Number(Math.max(-5.7, Math.min(2.7, re)).toFixed(2)),
      im: Number(Math.max(0, Math.min(4.7, Math.abs(im) < 0.2 ? 0 : Math.abs(im))).toFixed(2)),
    };
  };

  const drawSPlane = useCallback(() => {
    const canvas = sPlaneRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    // LHP stable tint vs RHP unstable tint
    const jwAxis = toCanvasXY(0, 0, W, H);
    ctx.fillStyle = darkMode ? 'rgba(16, 185, 129, 0.08)' : 'rgba(16, 185, 129, 0.07)';
    ctx.fillRect(0, 0, jwAxis.x, H);
    ctx.fillStyle = darkMode ? 'rgba(244, 63, 94, 0.11)' : 'rgba(244, 63, 94, 0.08)';
    ctx.fillRect(jwAxis.x, 0, W - jwAxis.x, H);

    // Gridlines
    ctx.strokeStyle = darkMode ? 'rgba(255,255,255,0.09)' : 'rgba(15,23,42,0.09)';
    ctx.lineWidth = 1;
    for (let r = -5; r <= 2; r++) {
      const p = toCanvasXY(r, 0, W, H);
      ctx.beginPath();
      ctx.moveTo(p.x, 0);
      ctx.lineTo(p.x, H);
      ctx.stroke();
    }
    for (let i = -4; i <= 4; i++) {
      const p = toCanvasXY(0, i, W, H);
      ctx.beginPath();
      ctx.moveTo(0, p.y);
      ctx.lineTo(W, p.y);
      ctx.stroke();
    }

    // Real & Imag Axes
    ctx.strokeStyle = darkMode ? 'rgba(248, 250, 252, 0.55)' : 'rgba(15, 23, 42, 0.55)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(jwAxis.x, 0);
    ctx.lineTo(jwAxis.x, H);
    ctx.moveTo(0, jwAxis.y);
    ctx.lineTo(W, jwAxis.y);
    ctx.stroke();

    ctx.fillStyle = darkMode ? '#94a3b8' : '#475569';
    ctx.font = '11px Inter, sans-serif';
    ctx.fillText('Stable LHP (σ < 0)', 10, 18);
    ctx.fillText('Unstable RHP', jwAxis.x + 8, 18);
    ctx.fillText('jω', jwAxis.x + 6, 34);
    ctx.fillText('σ', W - 16, jwAxis.y - 6);

    // Draw Poles (X)
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 2.6;
    for (const p of analysis.allPoles) {
      const pt = toCanvasXY(p.re, p.im, W, H);
      ctx.beginPath();
      ctx.moveTo(pt.x - 7, pt.y - 7);
      ctx.lineTo(pt.x + 7, pt.y + 7);
      ctx.moveTo(pt.x + 7, pt.y - 7);
      ctx.lineTo(pt.x - 7, pt.y + 7);
      ctx.stroke();
    }

    // Draw Zeros (O)
    ctx.strokeStyle = '#3b82f6';
    ctx.lineWidth = 2.6;
    for (const z of analysis.allZeros) {
      const pt = toCanvasXY(z.re, z.im, W, H);
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 7.5, 0, Math.PI * 2);
      ctx.stroke();
    }
  }, [analysis.allPoles, analysis.allZeros, darkMode]);

  useEffect(() => {
    drawSPlane();
  }, [drawSPlane]);

  const handleSPlanePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = sPlaneRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const cx = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const cy = ((e.clientY - rect.top) / rect.height) * canvas.height;
    const { re, im } = toSPlane(cx, cy, canvas.width, canvas.height);

    if (addMode === 'pole') {
      if (poles.length < 4) {
        setPoles((prev) => [...prev, { id: `p_${Date.now()}`, re, im }]);
        setActivePreset('Custom s-Plane');
      }
      setAddMode('move');
      return;
    }
    if (addMode === 'zero') {
      if (zeros.length < 3) {
        setZeros((prev) => [...prev, { id: `z_${Date.now()}`, re, im }]);
        setActivePreset('Custom s-Plane');
      }
      setAddMode('move');
      return;
    }

    // Hit-test existing poles & zeros (check both upper and conjugate mirror)
    let best: DragTarget = null;
    let bestDist = 20;
    for (const p of poles) {
      const u = toCanvasXY(p.re, p.im, canvas.width, canvas.height);
      const l = toCanvasXY(p.re, -p.im, canvas.width, canvas.height);
      const d = Math.min(Math.hypot(cx - u.x, cy - u.y), Math.hypot(cx - l.x, cy - l.y));
      if (d < bestDist) {
        bestDist = d;
        best = { kind: 'pole', id: p.id };
      }
    }
    for (const z of zeros) {
      const u = toCanvasXY(z.re, z.im, canvas.width, canvas.height);
      const l = toCanvasXY(z.re, -z.im, canvas.width, canvas.height);
      const d = Math.min(Math.hypot(cx - u.x, cy - u.y), Math.hypot(cx - l.x, cy - l.y));
      if (d < bestDist) {
        bestDist = d;
        best = { kind: 'zero', id: z.id };
      }
    }
    dragRef.current = best;
  };

  const handleSPlanePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const target = dragRef.current;
    const canvas = sPlaneRef.current;
    if (!target || !canvas) return;
    const rect = canvas.getBoundingClientRect();
    const cx = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const cy = ((e.clientY - rect.top) / rect.height) * canvas.height;
    const { re, im } = toSPlane(cx, cy, canvas.width, canvas.height);
    setActivePreset('Custom s-Plane');
    if (target.kind === 'pole') {
      setPoles((prev) => prev.map((p) => (p.id === target.id ? { ...p, re, im } : p)));
    } else {
      setZeros((prev) => prev.map((z) => (z.id === target.id ? { ...z, re, im } : z)));
    }
  };

  // WebAudio Harmonic Synth Lifecycle
  const stopAudio = useCallback(() => {
    try {
      oscRef.current?.stop();
      oscRef.current?.disconnect();
    } catch {
      // ignore already stopped
    }
    if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
      audioCtxRef.current.close().catch(() => {});
    }
    oscRef.current = null;
    filterRef.current = null;
    analyserRef.current = null;
    audioCtxRef.current = null;
    setAudioRunning(false);
  }, []);

  const toggleAudio = async () => {
    if (audioRunning) {
      stopAudio();
      return;
    }
    try {
      const AudioCtor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtor();
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      const analyser = ctx.createAnalyser();

      osc.type = waveform;
      osc.frequency.value = fundamentalHz;
      filter.type = filterType;
      filter.frequency.value = cutoffHz;
      filter.Q.value = qFactor;
      gain.gain.value = 0.14;
      analyser.fftSize = 512;

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(analyser);
      analyser.connect(ctx.destination);
      osc.start();

      audioCtxRef.current = ctx;
      oscRef.current = osc;
      filterRef.current = filter;
      analyserRef.current = analyser;
      setAudioRunning(true);
    } catch {
      setAudioRunning(false);
    }
  };

  useEffect(() => {
    if (oscRef.current) {
      oscRef.current.type = waveform;
      oscRef.current.frequency.setTargetAtTime(fundamentalHz, audioCtxRef.current?.currentTime ?? 0, 0.02);
    }
  }, [fundamentalHz, waveform]);

  useEffect(() => {
    if (filterRef.current) {
      filterRef.current.type = filterType;
      filterRef.current.frequency.setTargetAtTime(cutoffHz, audioCtxRef.current?.currentTime ?? 0, 0.02);
      filterRef.current.Q.setTargetAtTime(qFactor, audioCtxRef.current?.currentTime ?? 0, 0.02);
    }
  }, [cutoffHz, filterType, qFactor]);

  useEffect(() => {
    return () => stopAudio();
  }, [stopAudio]);

  // Draw live WebAudio waveform or synthesized analytical wave preview
  useEffect(() => {
    let raf = 0;
    const renderScope = (t: number) => {
      const canvas = scopeRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const W = canvas.width;
          const H = canvas.height;
          ctx.clearRect(0, 0, W, H);
          ctx.fillStyle = darkMode ? '#090d16' : '#f8fafc';
          ctx.fillRect(0, 0, W, H);

          ctx.strokeStyle = darkMode ? '#22d3ee' : '#0284c7';
          ctx.lineWidth = 2.2;
          ctx.beginPath();

          if (audioRunning && analyserRef.current) {
            const buf = new Uint8Array(analyserRef.current.frequencyBinCount);
            analyserRef.current.getByteTimeDomainData(buf);
            for (let i = 0; i < buf.length; i++) {
              const x = (i / (buf.length - 1)) * W;
              const y = ((buf[i] - 128) / 128) * (H * 0.42) + H * 0.5;
              if (i === 0) ctx.moveTo(x, y);
              else ctx.lineTo(x, y);
            }
          } else {
            // Analytical filtered harmonic Fourier preview when synth audio is muted
            const numHarm = Math.max(1, Math.min(18, Math.round(cutoffHz / fundamentalHz)));
            const resBoost = Math.min(1.8, Math.max(0.4, qFactor / 5));
            for (let i = 0; i <= 160; i++) {
              const xNorm = i / 160;
              let val = 0;
              for (let k = 1; k <= numHarm; k++) {
                if (waveform === 'square' && k % 2 === 0) continue;
                const amp = waveform === 'triangle' ? ((k % 2 === 1 ? 1 : 0) * ((k % 4 === 1 ? 1 : -1) / (k * k))) : 1 / k;
                const fHarm = k * fundamentalHz;
                let weight = 1;
                if (filterType === 'lowpass') weight = fHarm <= cutoffHz ? 1 : Math.pow(cutoffHz / fHarm, 2);
                else if (filterType === 'highpass') weight = fHarm >= cutoffHz ? 1 : Math.pow(fHarm / cutoffHz, 2);
                else if (filterType === 'bandpass') weight = Math.exp(-Math.pow((fHarm - cutoffHz) / (cutoffHz / Math.max(1, qFactor)), 2)) * resBoost;
                else if (filterType === 'notch') weight = 1 - 0.9 * Math.exp(-Math.pow((fHarm - cutoffHz) / (cutoffHz * 0.2), 2));
                val += amp * weight * Math.sin(2 * Math.PI * k * (xNorm * 2.5 + t * 0.00025));
              }
              const px = xNorm * W;
              const py = H * 0.5 - val * H * 0.26;
              if (i === 0) ctx.moveTo(px, py);
              else ctx.lineTo(px, py);
            }
          }
          ctx.stroke();
        }
      }
      raf = requestAnimationFrame(renderScope);
    };
    raf = requestAnimationFrame(renderScope);
    return () => cancelAnimationFrame(raf);
  }, [audioRunning, cutoffHz, darkMode, filterType, fundamentalHz, qFactor, waveform]);

  const responsePod: Pod = useMemo(() => {
    if (viewChart === 'step') {
      return {
        id: 'ctrl-step',
        title: 'Closed-Loop / Open-Loop Unit Step Response y(t)',
        type: 'plotly',
        plot_kind: '2d',
        data: [
          {
            type: 'scatter',
            mode: 'lines',
            name: 'y(t)',
            x: analysis.stepT,
            y: analysis.stepY,
            line: { color: analysis.isStable ? '#10b981' : '#ef4444', width: 2.8 },
          },
          {
            type: 'scatter',
            mode: 'lines',
            name: 'Setpoint = 1',
            x: [0, 10],
            y: [1, 1],
            line: { color: '#94a3b8', dash: 'dot', width: 1.4 },
          },
        ],
        layout: {
          height: 330,
          margin: { l: 48, r: 20, t: 24, b: 40 },
          xaxis: { title: 'Time t (s)' },
          yaxis: { title: 'Amplitude y(t)' },
        },
      };
    }
    if (viewChart === 'bode') {
      return {
        id: 'ctrl-bode',
        title: 'Bode Magnitude (dB) vs Phase (°)',
        type: 'plotly',
        plot_kind: '2d',
        data: [
          {
            type: 'scatter',
            mode: 'lines',
            name: '|H(jω)| dB',
            x: analysis.bodeW,
            y: analysis.bodeMagDb,
            line: { color: '#3b82f6', width: 2.5 },
          },
          {
            type: 'scatter',
            mode: 'lines',
            name: 'Phase (°)',
            x: analysis.bodeW,
            y: analysis.bodePhaseDeg,
            yaxis: 'y2',
            line: { color: '#f59e0b', width: 2, dash: 'dash' },
          },
        ],
        layout: {
          height: 330,
          margin: { l: 48, r: 52, t: 24, b: 40 },
          xaxis: { title: 'Frequency ω (rad/s)', type: 'log' },
          yaxis: { title: 'Magnitude (dB)' },
          yaxis2: { title: 'Phase (deg)', overlaying: 'y', side: 'right' },
        },
      };
    }
    return {
      id: 'ctrl-nyquist',
      title: 'Nyquist Stability Contour H(jω)',
      type: 'plotly',
      plot_kind: '2d',
      data: [
        {
          type: 'scatter',
          mode: 'lines',
          name: 'H(jω)',
          x: analysis.nyquistRe,
          y: analysis.nyquistIm,
          line: { color: '#8b5cf6', width: 2.4 },
        },
        {
          type: 'scatter',
          mode: 'markers',
          name: 'Critical Point (-1, 0)',
          x: [-1],
          y: [0],
          marker: { color: '#ef4444', size: 10, symbol: 'cross' },
        },
      ],
      layout: {
        height: 330,
        margin: { l: 48, r: 20, t: 24, b: 40 },
        xaxis: { title: 'Re H(jω)' },
        yaxis: { title: 'Im H(jω)' },
      },
    };
  }, [analysis, viewChart]);

  return (
    <section className="topic-page" style={{ animation: 'fadeIn 0.25s ease' }}>
      <div className="topic-hero-banner" style={{ borderLeft: '4px solid #10b981' }}>
        <div>
          <span className="topic-category-label" style={{ color: '#10b981' }}>
            Control Systems &amp; WebAudio DSP
          </span>
          <h1 className="topic-title-main">S-Plane Pole-Zero &amp; WebAudio Filter Studio</h1>
          <p className="topic-subtitle-text">
            Drag poles (×) and zeros (○) across the complex s-plane to watch Step Response, Bode gain/phase, and Nyquist contours morph live — plus audition real harmonic synthesis via WebAudio Biquad filters.
          </p>
        </div>
        <div className="topic-header-actions" style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {CONTROL_PRESETS.map((pr) => (
            <button
              key={pr.id}
              type="button"
              className={`filter-pill ${activePreset === pr.name ? 'active' : ''}`}
              onClick={() => {
                setPoles([...pr.poles]);
                setZeros([...pr.zeros]);
                setActivePreset(pr.name);
              }}
            >
              {pr.name}
            </button>
          ))}
        </div>
      </div>

      <div className="frontier-two-col">
        <div className="canvas-stage-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', flexWrap: 'wrap', gap: '8px' }}>
            <strong>Interactive Complex s-Plane (Drag × Poles / ○ Zeros)</strong>
            <div style={{ display: 'flex', gap: '6px' }}>
              <button type="button" className={`filter-pill ${addMode === 'move' ? 'active' : ''}`} onClick={() => setAddMode('move')}>Drag Root</button>
              <button type="button" className={`filter-pill ${addMode === 'pole' ? 'active' : ''}`} onClick={() => setAddMode('pole')}>+ Add Pole</button>
              <button type="button" className={`filter-pill ${addMode === 'zero' ? 'active' : ''}`} onClick={() => setAddMode('zero')}>+ Add Zero</button>
            </div>
          </div>

          <canvas
            ref={sPlaneRef}
            width={480}
            height={330}
            onPointerDown={handleSPlanePointerDown}
            onPointerMove={handleSPlanePointerMove}
            onPointerUp={() => { dragRef.current = null; }}
            onPointerLeave={() => { dragRef.current = null; }}
            style={{
              width: '100%',
              height: 'auto',
              borderRadius: '10px',
              border: '1px solid var(--border)',
              cursor: addMode === 'move' ? 'grab' : 'crosshair',
              touchAction: 'none',
            }}
          />

          <div className="kpi-grid-3" style={{ marginTop: '12px' }}>
            <div className="kpi-chip">
              <span>Stability</span>
              <strong style={{ color: analysis.isStable ? '#10b981' : '#ef4444' }}>
                {analysis.isStable ? 'BIBO Stable' : 'Unstable (RHP)'}
              </strong>
            </div>
            <div className="kpi-chip">
              <span>Damping ζ / ω_n</span>
              <strong>
                {analysis.dominantDamping ?? '—'} / {analysis.naturalFreq ?? '—'}
              </strong>
            </div>
            <div className="kpi-chip">
              <span>Overshoot / Settle</span>
              <strong>
                {analysis.overshootPct !== null ? `${analysis.overshootPct}% (${analysis.settlingTime}s)` : 'Divergent'}
              </strong>
            </div>
          </div>
        </div>

        <div className="pod-card" style={{ padding: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', flexWrap: 'wrap', gap: '8px' }}>
            <h3 style={{ margin: 0, fontSize: '0.98rem' }}>System Transfer &amp; Stability Plots</h3>
            <div style={{ display: 'flex', gap: '6px' }}>
              <button type="button" className={`filter-pill ${viewChart === 'step' ? 'active' : ''}`} onClick={() => setViewChart('step')}>Step Response</button>
              <button type="button" className={`filter-pill ${viewChart === 'bode' ? 'active' : ''}`} onClick={() => setViewChart('bode')}>Bode Plot</button>
              <button type="button" className={`filter-pill ${viewChart === 'nyquist' ? 'active' : ''}`} onClick={() => setViewChart('nyquist')}>Nyquist</button>
            </div>
          </div>
          <PlotlyChart pod={responsePod} darkMode={darkMode} />
        </div>
      </div>

      {/* Live WebAudio Synthesizer & Biquad Filter */}
      <div className="pod-card" style={{ padding: '18px', marginTop: '16px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '12px' }}>
          <div>
            <h3 style={{ margin: 0, fontSize: '1rem' }}>Live WebAudio Fourier Synthesizer &amp; Biquad DSP Filter</h3>
            <p style={{ margin: '2px 0 0', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
              Real-time browser audio synthesis routed through a 2nd-order IIR digital Biquad filter.
            </p>
          </div>
          <button
            type="button"
            className="btn-primary-sm"
            onClick={toggleAudio}
            style={{ background: audioRunning ? '#ef4444' : '#10b981', borderColor: 'transparent', color: '#fff', padding: '8px 16px', borderRadius: '8px', fontWeight: 700, cursor: 'pointer' }}
          >
            {audioRunning ? 'Mute Audio Synth' : 'Start Live Audio Synth'}
          </button>
        </div>

        <div className="frontier-two-col">
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <label style={{ fontSize: '0.84rem' }}>
              Harmonic Waveform:
              <select
                value={waveform}
                onChange={(e) => setWaveform(e.target.value as 'sawtooth' | 'square' | 'triangle')}
                style={{ width: '100%', marginTop: '4px', padding: '6px' }}
              >
                <option value="sawtooth">Sawtooth (All Harmonics 1/k)</option>
                <option value="square">Square (Odd Harmonics)</option>
                <option value="triangle">Triangle (Soft 1/k²)</option>
              </select>
            </label>

            <label style={{ fontSize: '0.84rem' }}>
              DSP Filter Topology:
              <select
                value={filterType}
                onChange={(e) => setFilterType(e.target.value as BiquadFilterType)}
                style={{ width: '100%', marginTop: '4px', padding: '6px' }}
              >
                <option value="lowpass">Low-Pass (Butterworth/Resonant)</option>
                <option value="bandpass">Band-Pass Formant</option>
                <option value="highpass">High-Pass Filter</option>
                <option value="notch">Notch / Band-Reject</option>
              </select>
            </label>

            <label style={{ fontSize: '0.84rem' }}>
              Pitch f₀: <strong>{fundamentalHz.toFixed(1)} Hz</strong>
              <input type="range" min={80} max={440} step={2} value={fundamentalHz} onChange={(e) => setFundamentalHz(Number(e.target.value))} style={{ width: '100%' }} />
            </label>

            <label style={{ fontSize: '0.84rem' }}>
              Cutoff Frequency f_c: <strong>{cutoffHz} Hz</strong>
              <input type="range" min={150} max={4500} step={20} value={cutoffHz} onChange={(e) => setCutoffHz(Number(e.target.value))} style={{ width: '100%' }} />
            </label>

            <label style={{ fontSize: '0.84rem', gridColumn: '1 / -1' }}>
              Resonance Factor Q: <strong>{qFactor.toFixed(1)}</strong>
              <input type="range" min={0.5} max={15} step={0.2} value={qFactor} onChange={(e) => setQFactor(Number(e.target.value))} style={{ width: '100%' }} />
            </label>
          </div>

          <div>
            <canvas
              ref={scopeRef}
              width={480}
              height={150}
              style={{ width: '100%', height: 'auto', borderRadius: '10px', border: '1px solid var(--border)' }}
            />
            <div style={{ marginTop: '8px', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
              Discrete Z-domain filter transfer: <MathText latex="H(z) = \frac{b_0 + b_1 z^{-1} + b_2 z^{-2}}{1 + a_1 z^{-1} + a_2 z^{-2}}" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
