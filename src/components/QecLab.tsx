import React, { useEffect, useMemo, useRef, useState } from 'react';
import { MathText } from './MathText';
import { PlotlyChart } from './PlotlyChart';
import { Pod } from '../types';
import {
  evaluateQecLattice,
  InitialQubitState,
  multiplyPaulis,
  PauliErr,
  QecCodeType,
  simulateDecoherence,
} from '../utils/qecEngine';

interface QecLabProps {
  darkMode: boolean;
}

export const QecLab: React.FC<QecLabProps> = ({ darkMode }) => {
  // Part A: Kraus Noise & Decoherence Bloch Sphere
  const [initialState, setInitialState] = useState<InitialQubitState>('plus');
  const [customThetaDeg, setCustomThetaDeg] = useState(55);
  const [customPhiDeg, setCustomPhiDeg] = useState(35);
  const [pBitFlip, setPBitFlip] = useState(0.08);
  const [pPhaseFlip, setPPhaseFlip] = useState(0.12);
  const [gammaT1, setGammaT1] = useState(0.25);
  const [pDepolarize, setPDepolarize] = useState(0.05);

  // Part B: Stabilizer & Surface Code Parity Lattice
  const [codeType, setCodeType] = useState<QecCodeType>('surface9');
  const [dataErrors, setDataErrors] = useState<PauliErr[]>(['I', 'I', 'I', 'I', 'X', 'I', 'I', 'I', 'I']);

  const blochCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const deco = useMemo(
    () =>
      simulateDecoherence({
        initialState,
        customThetaDeg,
        customPhiDeg,
        pBitFlip,
        pPhaseFlip,
        gammaT1,
        pDepolarize,
      }),
    [customPhiDeg, customThetaDeg, gammaT1, initialState, pBitFlip, pDepolarize, pPhaseFlip],
  );

  const lattice = useMemo(() => evaluateQecLattice(codeType, dataErrors), [codeType, dataErrors]);

  // Draw 3D-projected shrinking Bloch sphere vector
  useEffect(() => {
    const canvas = blochCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = darkMode ? '#090d16' : '#f8fafc';
    ctx.fillRect(0, 0, W, H);

    const cx = W * 0.5;
    const cy = H * 0.52;
    const R = Math.min(W, H) * 0.37;

    // Sphere wireframe & equator
    ctx.strokeStyle = darkMode ? 'rgba(148,163,184,0.35)' : 'rgba(100,116,139,0.38)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(cx, cy, R, R * 0.32, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Axes |0>, |1>, |+>
    ctx.strokeStyle = darkMode ? 'rgba(226,232,240,0.28)' : 'rgba(51,65,85,0.25)';
    ctx.beginPath();
    ctx.moveTo(cx, cy - R - 10);
    ctx.lineTo(cx, cy + R + 10);
    ctx.moveTo(cx - R - 12, cy);
    ctx.lineTo(cx + R + 12, cy);
    ctx.stroke();

    ctx.fillStyle = darkMode ? '#cbd5e1' : '#334155';
    ctx.font = 'bold 12px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('|0⟩', cx, cy - R - 14);
    ctx.fillText('|1⟩', cx, cy + R + 18);
    ctx.fillText('|+⟩', cx + R + 22, cy + 4);

    // Project (rx, ry, rz) into pseudo-3D screen coordinates
    const projX = cx + (deco.ry * 0.85 + deco.rx * 0.45) * R;
    const projY = cy - deco.rz * R + deco.rx * 0.28 * R;

    // Draw Shrunk Decohered State Vector
    ctx.strokeStyle = '#ec4899';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(projX, projY);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(projX, projY, 6.5, 0, Math.PI * 2);
    ctx.fillStyle = '#ec4899';
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }, [darkMode, deco]);

  const decayPod: Pod = useMemo(
    () => ({
      id: 'qec-decay',
      title: 'Decoherence Time Evolution (Purity Tr(ρ²) & Coherence |2ρ₀₁|)',
      type: 'plotly',
      plot_kind: '2d',
      data: [
        {
          type: 'scatter',
          mode: 'lines',
          name: 'Purity Tr(ρ²)',
          x: deco.tGrid,
          y: deco.purityCurve,
          line: { color: '#8b5cf6', width: 2.6 },
        },
        {
          type: 'scatter',
          mode: 'lines',
          name: 'Off-Diagonal |2ρ₀₁|',
          x: deco.tGrid,
          y: deco.coherenceCurve,
          line: { color: '#ec4899', width: 2.3, dash: 'dash' },
        },
      ],
      layout: {
        height: 245,
        margin: { l: 46, r: 18, t: 22, b: 36 },
        xaxis: { title: 'Noise Exposure t / τ' },
        yaxis: { title: 'Value', range: [0, 1.05] },
      },
    }),
    [deco],
  );

  const cycleQubitError = (qIdx: number) => {
    const order: PauliErr[] = ['I', 'X', 'Z', 'Y'];
    setDataErrors((prev) => {
      const next = [...prev];
      const cur = next[qIdx] ?? 'I';
      next[qIdx] = order[(order.indexOf(cur) + 1) % order.length];
      return next;
    });
  };

  const injectRandomError = () => {
    const count = codeType === 'surface9' ? 9 : 3;
    const pool: PauliErr[] = codeType === 'bitflip3' ? ['X'] : codeType === 'phaseflip3' ? ['Z'] : ['X', 'Z', 'Y'];
    const target = Math.floor(Math.random() * count);
    const next = Array.from({ length: count }, (_, i) => (i === target ? pool[Math.floor(Math.random() * pool.length)] : 'I')) as PauliErr[];
    setDataErrors(next);
  };

  const applyDecodedRecovery = () => {
    setDataErrors((prev) => {
      const next = [...prev];
      for (const fix of lattice.suggestedFixes) {
        next[fix.qubit] = multiplyPaulis(next[fix.qubit] ?? 'I', fix.fix);
      }
      return next;
    });
  };

  return (
    <section className="topic-page" style={{ animation: 'fadeIn 0.25s ease' }}>
      <div className="topic-hero-banner" style={{ borderLeft: '4px solid #ec4899' }}>
        <div>
          <span className="topic-category-label" style={{ color: '#ec4899' }}>
            Fault-Tolerant Quantum Computing &amp; Open Quantum Systems
          </span>
          <h1 className="topic-title-main">Quantum Error Correction &amp; Decoherence Lab</h1>
          <p className="topic-subtitle-text">
            Watch CPTP Kraus noise channels (T₁ relaxation, T₂ dephasing, bit/phase flips) shrink pure qubits inside the Bloch sphere, and inject/decode Pauli faults across 3-Qubit and d=3 Surface Code stabilizer lattices.
          </p>
        </div>
        <div className="topic-header-actions" style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button type="button" className={`filter-pill ${codeType === 'surface9' ? 'active' : ''}`} onClick={() => setCodeType('surface9')}>
            3×3 Surface Code
          </button>
          <button type="button" className={`filter-pill ${codeType === 'bitflip3' ? 'active' : ''}`} onClick={() => setCodeType('bitflip3')}>
            3-Qubit Bit-Flip
          </button>
          <button type="button" className={`filter-pill ${codeType === 'phaseflip3' ? 'active' : ''}`} onClick={() => setCodeType('phaseflip3')}>
            3-Qubit Phase-Flip
          </button>
        </div>
      </div>

      {/* Section 1: Kraus Noise & Shrinking Bloch Sphere */}
      <div className="frontier-two-col" style={{ marginBottom: '16px' }}>
        <div className="canvas-stage-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', flexWrap: 'wrap', gap: '8px' }}>
            <strong>Bloch Sphere Mixed-State Shrinkage (r = {deco.blochRadius.toFixed(3)})</strong>
            <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap' }}>
              {(['plus', 'zero', 'one', 'plusI', 'custom'] as InitialQubitState[]).map((st) => (
                <button
                  key={st}
                  type="button"
                  className={`filter-pill ${initialState === st ? 'active' : ''}`}
                  onClick={() => setInitialState(st)}
                >
                  {st === 'plus' ? '|+⟩' : st === 'zero' ? '|0⟩' : st === 'one' ? '|1⟩' : st === 'plusI' ? '|+i⟩' : 'Custom'}
                </button>
              ))}
            </div>
          </div>

          <canvas
            ref={blochCanvasRef}
            width={460}
            height={265}
            style={{ width: '100%', height: 'auto', borderRadius: '10px', border: '1px solid var(--border)' }}
          />

          <div className="kpi-grid-3" style={{ marginTop: '10px' }}>
            <div className="kpi-chip"><span>Purity Tr(ρ²)</span><strong>{deco.purity.toFixed(3)}</strong></div>
            <div className="kpi-chip"><span>Entropy S(ρ)</span><strong>{deco.entropyBits.toFixed(3)} bits</strong></div>
            <div className="kpi-chip"><span>State Fidelity</span><strong>{(deco.fidelity * 100).toFixed(1)}%</strong></div>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div className="pod-card" style={{ padding: '14px' }}>
            <h3 style={{ marginTop: 0, marginBottom: '8px', fontSize: '0.98rem' }}>Kraus Noise Channels ρ → Σ E_k ρ E_k†</h3>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <label style={{ fontSize: '0.82rem' }}>
                Bit-Flip p_X: <strong>{pBitFlip.toFixed(2)}</strong>
                <input type="range" min={0} max={0.5} step={0.01} value={pBitFlip} onChange={(e) => setPBitFlip(Number(e.target.value))} style={{ width: '100%' }} />
              </label>
              <label style={{ fontSize: '0.82rem' }}>
                Phase-Flip (T₂) p_Z: <strong>{pPhaseFlip.toFixed(2)}</strong>
                <input type="range" min={0} max={0.5} step={0.01} value={pPhaseFlip} onChange={(e) => setPPhaseFlip(Number(e.target.value))} style={{ width: '100%' }} />
              </label>
              <label style={{ fontSize: '0.82rem' }}>
                T₁ Amplitude Damping γ: <strong>{gammaT1.toFixed(2)}</strong>
                <input type="range" min={0} max={0.95} step={0.02} value={gammaT1} onChange={(e) => setGammaT1(Number(e.target.value))} style={{ width: '100%' }} />
              </label>
              <label style={{ fontSize: '0.82rem' }}>
                Depolarizing p_dep: <strong>{pDepolarize.toFixed(2)}</strong>
                <input type="range" min={0} max={0.75} step={0.02} value={pDepolarize} onChange={(e) => setPDepolarize(Number(e.target.value))} style={{ width: '100%' }} />
              </label>
              {initialState === 'custom' && (
                <>
                  <label style={{ fontSize: '0.82rem' }}>
                    θ: <strong>{customThetaDeg}°</strong>
                    <input type="range" min={0} max={180} value={customThetaDeg} onChange={(e) => setCustomThetaDeg(Number(e.target.value))} style={{ width: '100%' }} />
                  </label>
                  <label style={{ fontSize: '0.82rem' }}>
                    φ: <strong>{customPhiDeg}°</strong>
                    <input type="range" min={0} max={360} value={customPhiDeg} onChange={(e) => setCustomPhiDeg(Number(e.target.value))} style={{ width: '100%' }} />
                  </label>
                </>
              )}
            </div>
            <div style={{ marginTop: '8px', overflowX: 'auto' }}>
              <MathText
                latex={`\\rho = \\begin{pmatrix} ${deco.rho00.toFixed(3)} & ${deco.rho01r.toFixed(3)}${deco.rho01i >= 0 ? '+' : ''}${deco.rho01i.toFixed(3)}i \\\\ ${deco.rho01r.toFixed(3)}${-deco.rho01i >= 0 ? '+' : ''}${(-deco.rho01i).toFixed(3)}i & ${deco.rho11.toFixed(3)} \\end{pmatrix}`}
              />
            </div>
          </div>

          <div className="pod-card" style={{ padding: '12px' }}>
            <PlotlyChart pod={decayPod} darkMode={darkMode} />
          </div>
        </div>
      </div>

      {/* Section 2: Interactive QEC Stabilizer & Surface Code Parity Decoder */}
      <div className="pod-card" style={{ padding: '18px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '12px' }}>
          <div>
            <h3 style={{ margin: 0, fontSize: '1.02rem' }}>
              Interactive {codeType === 'surface9' ? 'd = 3 Surface Code (9 Data + 8 Stabilizers)' : codeType === 'bitflip3' ? '3-Qubit Bit-Flip Code' : '3-Qubit Phase-Flip Code'}
            </h3>
            <p style={{ margin: '2px 0 0', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
              Click any data qubit below to cycle Pauli errors (I → X → Z → Y), watch parity syndromes fire, and trigger Syndrome Decoding.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button type="button" className="btn-secondary-sm" onClick={injectRandomError}>
              Inject Single Pauli Fault
            </button>
            <button
              type="button"
              className="btn-primary-sm"
              disabled={lattice.suggestedFixes.length === 0}
              onClick={applyDecodedRecovery}
              style={{ background: '#10b981', color: '#fff', border: 'none', padding: '7px 14px', borderRadius: '8px', fontWeight: 700, cursor: lattice.suggestedFixes.length ? 'pointer' : 'not-allowed' }}
            >
              Decode &amp; Apply Recovery
            </button>
            <button
              type="button"
              className="btn-secondary-sm"
              onClick={() => setDataErrors(Array(codeType === 'surface9' ? 9 : 3).fill('I'))}
            >
              Clear All Faults
            </button>
          </div>
        </div>

        <div className="frontier-two-col">
          <div>
            <strong style={{ fontSize: '0.86rem', display: 'block', marginBottom: '8px' }}>Data Qubit Lattice (Click to Fault):</strong>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: codeType === 'surface9' ? 'repeat(3, 86px)' : 'repeat(3, 96px)',
                gap: '10px',
              }}
            >
              {lattice.dataErrors.map((err, idx) => {
                const bg =
                  err === 'I'
                    ? 'var(--bg-page)'
                    : err === 'X'
                      ? 'rgba(239, 68, 68, 0.18)'
                      : err === 'Z'
                        ? 'rgba(59, 130, 246, 0.18)'
                        : 'rgba(168, 85, 247, 0.22)';
                const col =
                  err === 'I' ? 'var(--text-primary)' : err === 'X' ? '#ef4444' : err === 'Z' ? '#3b82f6' : '#a855f7';
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => cycleQubitError(idx)}
                    style={{
                      height: '66px',
                      borderRadius: '10px',
                      border: `2px solid ${err === 'I' ? 'var(--border)' : col}`,
                      background: bg,
                      color: col,
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontWeight: 700,
                    }}
                  >
                    <span style={{ fontSize: '0.72rem', opacity: 0.78 }}>d{idx}</span>
                    <span style={{ fontSize: '1.15rem' }}>{err === 'I' ? 'I (OK)' : err}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <strong style={{ fontSize: '0.86rem', display: 'block', marginBottom: '8px' }}>Ancilla Stabilizer Syndrome Measurements:</strong>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '12px' }}>
              {lattice.syndromes.map((s) => (
                <div
                  key={s.id}
                  style={{
                    padding: '6px 12px',
                    borderRadius: '8px',
                    border: `1.5px solid ${s.triggered ? '#f59e0b' : 'var(--border)'}`,
                    background: s.triggered ? 'rgba(245, 158, 11, 0.2)' : 'var(--bg-page)',
                    color: s.triggered ? '#f59e0b' : 'var(--text-secondary)',
                    fontWeight: 700,
                    fontSize: '0.82rem',
                  }}
                >
                  {s.label}: {s.triggered ? 'SYNDROME -1' : '+1'}
                </div>
              ))}
            </div>
            <div
              style={{
                padding: '10px 12px',
                borderRadius: '8px',
                background:
                  lattice.logicalStatus === 'logical_fault'
                    ? 'rgba(239, 68, 68, 0.12)'
                    : lattice.logicalStatus === 'correctable'
                      ? 'rgba(245, 158, 11, 0.12)'
                      : 'rgba(16, 185, 129, 0.12)',
                fontSize: '0.86rem',
                fontWeight: 600,
              }}
            >
              Decoder Verdict: {lattice.summary}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
