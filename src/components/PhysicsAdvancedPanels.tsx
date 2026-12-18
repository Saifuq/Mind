import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Flame, RotateCcw } from 'lucide-react';
import {
  computeThinLens,
  createGasParticles,
  evalElectricField,
  evalHydrogenOrbitalDensity,
  initQuantumWavepacket,
  stepCyclotronRk4,
  stepGasParticles,
  stepQuantumTunneling,
  type CyclotronState,
  type GasParticle,
  type PointCharge,
  type QuantumSimState,
} from '../utils/physicsSimAdvanced';

export const EmCyclotronPanel: React.FC<{ running: boolean }> = ({ running }) => {
  const [mode, setMode] = useState<'charges' | 'cyclotron'>('charges');
  const [charges, setCharges] = useState<PointCharge[]>([
    { id: 'q1', q: 1.5, x: 250, y: 210 },
    { id: 'q2', q: -1.5, x: 510, y: 210 },
  ]);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [bz, setBz] = useState<number>(1.4);
  const [exField, setExField] = useState<number>(0.15);
  const cycRef = useRef<CyclotronState>({ x: 180, y: 220, vx: 65, vy: 20 });
  const cycTrailRef = useRef<{ x: number; y: number }[]>([]);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    cycRef.current = { x: 180, y: 220, vx: 65, vy: 20 };
    cycTrailRef.current = [];
  }, [bz, exField, mode]);

  useEffect(() => {
    let raf = 0;
    const render = () => {
      const c = canvasRef.current;
      const ctx = c?.getContext('2d');
      if (c && ctx) {
        const W = c.width;
        const H = c.height;
        ctx.fillStyle = '#070b14';
        ctx.fillRect(0, 0, W, H);

        if (mode === 'charges') {
          // Sample E-field vectors on a clean grid
          for (let gx = 28; gx < W; gx += 36) {
            for (let gy = 28; gy < H; gy += 36) {
              const { ex, ey, v } = evalElectricField(charges, gx, gy);
              const mag = Math.hypot(ex, ey) || 1;
              const len = Math.min(20, 7 + Math.log1p(mag * 40) * 4);
              const ux = (ex / mag) * len;
              const uy = (ey / mag) * len;
              ctx.strokeStyle = v >= 0 ? 'rgba(244,63,94,0.65)' : 'rgba(56,189,248,0.65)';
              ctx.lineWidth = 1.4;
              ctx.beginPath();
              ctx.moveTo(gx - ux * 0.4, gy - uy * 0.4);
              ctx.lineTo(gx + ux * 0.6, gy + uy * 0.6);
              ctx.stroke();
              ctx.fillStyle = v >= 0 ? '#fda4af' : '#7dd3fc';
              ctx.fillRect(gx + ux * 0.6 - 1.5, gy + uy * 0.6 - 1.5, 3, 3);
            }
          }
          charges.forEach((ch) => {
            ctx.fillStyle = ch.q > 0 ? '#e11d48' : '#2563eb';
            ctx.beginPath();
            ctx.arc(ch.x, ch.y, 13, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 13px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(ch.q > 0 ? '+' : '−', ch.x, ch.y);
          });
        } else {
          if (running) {
            for (let s = 0; s < 3; s++) {
              cycRef.current = stepCyclotronRk4(cycRef.current, 1.0, bz, exField * 120, 0.015);
              if (cycRef.current.x > W - 20 || cycRef.current.x < 20) cycRef.current.vx *= -1;
              if (cycRef.current.y > H - 20 || cycRef.current.y < 20) cycRef.current.vy *= -1;
            }
            cycTrailRef.current.push({ x: cycRef.current.x, y: cycRef.current.y });
            if (cycTrailRef.current.length > 340) cycTrailRef.current.shift();
          }

          // Magnetic B field crosses into page
          ctx.fillStyle = 'rgba(56,189,248,0.22)';
          ctx.font = '12px monospace';
          for (let gx = 40; gx < W; gx += 64) {
            for (let gy = 40; gy < H; gy += 64) {
              ctx.fillText('⊗ B', gx, gy);
            }
          }

          ctx.strokeStyle = '#22c55e';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          cycTrailRef.current.forEach((pt, idx) => {
            if (idx === 0) ctx.moveTo(pt.x, pt.y);
            else ctx.lineTo(pt.x, pt.y);
          });
          ctx.stroke();

          ctx.fillStyle = '#facc15';
          ctx.beginPath();
          ctx.arc(cycRef.current.x, cycRef.current.y, 7, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      raf = window.requestAnimationFrame(render);
    };
    raf = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(raf);
  }, [mode, charges, running, bz, exField]);

  return (
    <div className="wb-grid">
      <div className="wb-canvas-card">
        <canvas
          ref={canvasRef}
          width={760}
          height={420}
          className="wb-canvas"
          style={{ cursor: mode === 'charges' ? (dragIdx !== null ? 'grabbing' : 'grab') : 'default' }}
          onPointerDown={(e) => {
            if (mode !== 'charges' || !canvasRef.current) return;
            const r = canvasRef.current.getBoundingClientRect();
            const px = ((e.clientX - r.left) / r.width) * canvasRef.current.width;
            const py = ((e.clientY - r.top) / r.height) * canvasRef.current.height;
            const hit = charges.findIndex((c) => Math.hypot(c.x - px, c.y - py) < 22);
            if (hit >= 0) setDragIdx(hit);
          }}
          onPointerMove={(e) => {
            if (dragIdx === null || !canvasRef.current) return;
            const r = canvasRef.current.getBoundingClientRect();
            const px = Math.max(20, Math.min(740, ((e.clientX - r.left) / r.width) * canvasRef.current.width));
            const py = Math.max(20, Math.min(400, ((e.clientY - r.top) / r.height) * canvasRef.current.height));
            setCharges((prev) => prev.map((c, idx) => (idx === dragIdx ? { ...c, x: px, y: py } : c)));
          }}
          onPointerUp={() => setDragIdx(null)}
          onPointerLeave={() => setDragIdx(null)}
        />
        <div className="wb-hud mono">
          {mode === 'charges'
            ? <span>Drag +q / −q charges on canvas to reshape dipole &amp; equipotentials</span>
            : <span>Lorentz Force F = q(E + v×B) | B_z = {bz.toFixed(1)} T | E_x = {exField.toFixed(2)}</span>}
        </div>
      </div>

      <aside className="wb-controls-card">
        <h3>EM &amp; Cyclotron Controls</h3>
        <div className="wb-seg">
          <button type="button" className={mode === 'charges' ? 'active' : ''} onClick={() => setMode('charges')}>E-Field Dipole</button>
          <button type="button" className={mode === 'cyclotron' ? 'active' : ''} onClick={() => setMode('cyclotron')}>Lorentz Cyclotron</button>
        </div>
        {mode === 'charges' ? (
          <div className="wb-presets-row">
            <button
              type="button"
              className="cl-mini-btn"
              onClick={() => setCharges((c) => (c.length < 4 ? [...c, { id: `q${c.length + 1}`, q: c.length % 2 === 0 ? 1.5 : -1.5, x: 380, y: 120 }] : c.slice(0, 2)))}
            >
              {charges.length < 3 ? '+ Add Quadrupole Charge' : 'Reset to Dipole (2)'}
            </button>
          </div>
        ) : (
          <>
            <label className="wb-field">
              <span>Magnetic Field B_z ({bz.toFixed(1)} T)</span>
              <input type="range" min={0.4} max={3.5} step={0.1} value={bz} onChange={(e) => setBz(Number(e.target.value))} />
            </label>
            <label className="wb-field">
              <span>Crossed E_x Drift ({exField.toFixed(2)} V/m)</span>
              <input type="range" min={-0.6} max={0.6} step={0.05} value={exField} onChange={(e) => setExField(Number(e.target.value))} />
            </label>
            <button type="button" className="cl-mini-btn" onClick={() => { cycRef.current = { x: 180, y: 220, vx: 65, vy: 20 }; cycTrailRef.current = []; }}>
              <RotateCcw size={13} /> Relaunch Particle
            </button>
          </>
        )}
      </aside>
    </div>
  );
};

export const QuantumTunnelingPanel: React.FC<{ running: boolean }> = ({ running }) => {
  const [qMode, setQMode] = useState<'tunnel' | 'orbital'>('tunnel');
  const [energyRatio, setEnergyRatio] = useState<number>(0.85);
  const [barrierWidth, setBarrierWidth] = useState<number>(8);
  const [orbital, setOrbital] = useState<'1s' | '2pz' | '3dz2' | '3dxz'>('3dz2');
  const [tunnelHud, setTunnelHud] = useState<{ tPct: number; rPct: number }>({ tPct: 0, rPct: 100 });
  const simRef = useRef<QuantumSimState>(initQuantumWavepacket(180, 0.52, 0.14, 8));
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const resetPacket = () => {
    const v0 = 0.14;
    const k0 = 0.45 * Math.sqrt(Math.max(0.3, energyRatio));
    simRef.current = initQuantumWavepacket(180, k0, v0, barrierWidth);
    setTunnelHud({ tPct: 0, rPct: 100 });
  };

  useEffect(() => {
    resetPacket();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [energyRatio, barrierWidth]);

  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const c = canvasRef.current;
      const ctx = c?.getContext('2d');
      if (c && ctx) {
        const W = c.width;
        const H = c.height;
        ctx.fillStyle = '#070b14';
        ctx.fillRect(0, 0, W, H);

        if (qMode === 'tunnel') {
          if (running) {
            const { transFrac, reflectFrac } = stepQuantumTunneling(simRef.current, 0.24);
            setTunnelHud({ tPct: transFrac * 100, rPct: reflectFrac * 100 });
          }
          const st = simRef.current;
          const dx = W / st.n;

          // Draw potential barrier
          ctx.fillStyle = 'rgba(244,63,94,0.28)';
          ctx.strokeStyle = '#f43f5e';
          for (let i = 0; i < st.n; i++) {
            if (st.pot[i] > 0) {
              const bh = Math.min(H * 0.7, st.pot[i] * H * 3.8);
              ctx.fillRect(i * dx, H - 30 - bh, dx + 1, bh);
            }
          }

          // Probability density |psi|^2
          ctx.strokeStyle = '#38bdf8';
          ctx.fillStyle = 'rgba(56,189,248,0.25)';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(0, H - 30);
          for (let i = 0; i < st.n; i++) {
            const p = st.re[i] * st.re[i] + st.im[i] * st.im[i];
            ctx.lineTo(i * dx, H - 30 - p * H * 7.2);
          }
          ctx.lineTo(W, H - 30);
          ctx.fill();
          ctx.stroke();

          // Real part Re(psi)
          ctx.strokeStyle = '#22c55e';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          for (let i = 0; i < st.n; i++) {
            const y = H - 105 - st.re[i] * 260;
            if (i === 0) ctx.moveTo(i * dx, y);
            else ctx.lineTo(i * dx, y);
          }
          ctx.stroke();
        } else {
          // Hydrogen Atomic Orbital |psi_{n,l,m}|^2 heatmap
          const step = 4;
          for (let py = 0; py < H; py += step) {
            for (let px = 0; px < W; px += step) {
              const x = ((px - W / 2) / (W * 0.44)) * 12;
              const z = ((H / 2 - py) / (H * 0.44)) * 12;
              const prob = evalHydrogenOrbitalDensity(orbital, x, z);
              const val = Math.min(1, Math.pow(prob * 3.8, 0.55));
              if (val > 0.03) {
                const r = Math.round(val * 255);
                const g = Math.round(val * val * 185);
                const b = Math.round(130 + val * 125);
                ctx.fillStyle = `rgb(${r},${g},${b})`;
                ctx.fillRect(px, py, step, step);
              }
            }
          }
        }
      }
      raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [qMode, running, orbital]);

  return (
    <div className="wb-grid">
      <div className="wb-canvas-card">
        <canvas ref={canvasRef} width={760} height={420} className="wb-canvas" />
        <div className="wb-hud mono">
          {qMode === 'tunnel' ? (
            <>
              <span>Reflected R = {tunnelHud.rPct.toFixed(1)}%</span>
              <span>Tunneled T = {tunnelHud.tPct.toFixed(1)}%</span>
              <span>E / V₀ = {energyRatio.toFixed(2)}</span>
            </>
          ) : (
            <span>Hydrogen Electron Cloud Cross-Section |ψ({orbital})|² in (x, z) plane</span>
          )}
        </div>
      </div>

      <aside className="wb-controls-card">
        <h3>Quantum Mechanics</h3>
        <div className="wb-seg">
          <button type="button" className={qMode === 'tunnel' ? 'active' : ''} onClick={() => setQMode('tunnel')}>1D Tunneling</button>
          <button type="button" className={qMode === 'orbital' ? 'active' : ''} onClick={() => setQMode('orbital')}>H Orbitals</button>
        </div>
        {qMode === 'tunnel' ? (
          <>
            <label className="wb-field">
              <span>Particle Energy E / V₀ ({energyRatio.toFixed(2)})</span>
              <input type="range" min={0.4} max={1.6} step={0.05} value={energyRatio} onChange={(e) => setEnergyRatio(Number(e.target.value))} />
            </label>
            <label className="wb-field">
              <span>Barrier Width ({barrierWidth} grid units)</span>
              <input type="range" min={3} max={18} value={barrierWidth} onChange={(e) => setBarrierWidth(Number(e.target.value))} />
            </label>
            <button type="button" className="cl-mini-btn" onClick={resetPacket}>
              <RotateCcw size={13} /> Fire Wavepacket Again
            </button>
          </>
        ) : (
          <label className="wb-field">
            <span>Eigenstate Orbital ψ(n, l, m)</span>
            <select value={orbital} onChange={(e) => setOrbital(e.target.value as typeof orbital)}>
              <option value="1s">1s (Spherical Ground State)</option>
              <option value="2pz">2p_z (Axial Dumbbell)</option>
              <option value="3dz2">3d_z² (Torus + Polar Lobes)</option>
              <option value="3dxz">3d_xz (Four-Leaf Clover)</option>
            </select>
          </label>
        )}
      </aside>
    </div>
  );
};

export const OpticsBenchPanel: React.FC = () => {
  const [optMode, setOptMode] = useState<'lens' | 'prism'>('lens');
  const [focalLen, setFocalLen] = useState<number>(125);
  const [objDist, setObjDist] = useState<number>(220);
  const [prismAngle, setPrismAngle] = useState<number>(26);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const lensRes = useMemo(() => computeThinLens(objDist, focalLen), [objDist, focalLen]);

  useEffect(() => {
    const c = canvasRef.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    const W = c.width;
    const H = c.height;
    const cx = W / 2;
    const cy = H / 2;
    ctx.fillStyle = '#070b14';
    ctx.fillRect(0, 0, W, H);

    if (optMode === 'lens') {
      // Optical axis
      ctx.strokeStyle = '#334155';
      ctx.beginPath();
      ctx.moveTo(0, cy);
      ctx.lineTo(W, cy);
      ctx.stroke();

      // Thin lens vertical glass shape
      ctx.fillStyle = 'rgba(56,189,248,0.18)';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(cx, cy, focalLen >= 0 ? 11 : 4, 155, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Focal points
      [cx - Math.abs(focalLen), cx + Math.abs(focalLen)].forEach((fx) => {
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.arc(fx, cy, 4, 0, Math.PI * 2);
        ctx.fill();
      });

      const objH = 68;
      const ox = cx - objDist;
      const oy = cy - objH;
      // Object arrow
      ctx.strokeStyle = '#22c55e';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(ox, cy);
      ctx.lineTo(ox, oy);
      ctx.stroke();

      // Image arrow
      const ix = cx + lensRes.di;
      const imgH = Math.max(-165, Math.min(165, objH * lensRes.magnification));
      const iy = cy - imgH;
      ctx.strokeStyle = lensRes.isVirtual ? 'rgba(244,63,94,0.65)' : '#f43f5e';
      if (lensRes.isVirtual) ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(ix, cy);
      ctx.lineTo(ix, iy);
      ctx.stroke();
      ctx.setLineDash([]);

      // Principal Ray 1 (parallel -> focus) & Ray 2 (through optical center)
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(cx, oy);
      ctx.lineTo(ix, iy);
      ctx.stroke();

      ctx.strokeStyle = '#a78bfa';
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(ix, iy);
      ctx.stroke();
    } else {
      // Triangular Dispersion Prism + 7-color Snell refraction
      const pTop: [number, number] = [cx, cy - 115];
      const pLeft: [number, number] = [cx - 125, cy + 100];
      const pRight: [number, number] = [cx + 125, cy + 100];
      ctx.fillStyle = 'rgba(148,163,184,0.18)';
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(...pTop);
      ctx.lineTo(...pRight);
      ctx.lineTo(...pLeft);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      const entry: [number, number] = [cx - 60, cy - 12];
      const rad = (prismAngle * Math.PI) / 180;
      // Incoming white ray
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(60, entry[1] + Math.sin(rad) * 180);
      ctx.lineTo(...entry);
      ctx.stroke();

      const spectrum = [
        { col: '#ef4444', n: 1.51 },
        { col: '#f97316', n: 1.525 },
        { col: '#eab308', n: 1.54 },
        { col: '#22c55e', n: 1.555 },
        { col: '#06b6d4', n: 1.572 },
        { col: '#3b82f6', n: 1.59 },
        { col: '#a855f7', n: 1.612 },
      ];
      spectrum.forEach((sp, i) => {
        const bend = (sp.n - 1) * (0.45 + rad * 0.6) + i * 0.015;
        const exitPt: [number, number] = [cx + 58 + i * 1.5, entry[1] - 4 + i * 5.2];
        ctx.strokeStyle = sp.col;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(...entry);
        ctx.lineTo(...exitPt);
        ctx.lineTo(W - 40, exitPt[1] + Math.tan(bend) * 185);
        ctx.stroke();
      });
    }
  }, [optMode, focalLen, objDist, lensRes, prismAngle]);

  return (
    <div className="wb-grid">
      <div className="wb-canvas-card">
        <canvas ref={canvasRef} width={760} height={420} className="wb-canvas" />
        <div className="wb-hud mono">
          {optMode === 'lens' ? (
            <>
              <span>Image d_i = {lensRes.di.toFixed(1)} px</span>
              <span>Mag M = {lensRes.magnification.toFixed(2)}×</span>
              <span>{lensRes.isVirtual ? 'Virtual Upright' : 'Real Inverted'}</span>
            </>
          ) : (
            <span>Cauchy Glass Prism Dispersion (λ = 650 nm Red → 410 nm Violet)</span>
          )}
        </div>
      </div>

      <aside className="wb-controls-card">
        <h3>Optics Parameters</h3>
        <div className="wb-seg">
          <button type="button" className={optMode === 'lens' ? 'active' : ''} onClick={() => setOptMode('lens')}>Thin Lens Rays</button>
          <button type="button" className={optMode === 'prism' ? 'active' : ''} onClick={() => setOptMode('prism')}>Prism Rainbow</button>
        </div>
        {optMode === 'lens' ? (
          <>
            <label className="wb-field">
              <span>Focal Length f ({focalLen > 0 ? `+${focalLen}` : focalLen} px)</span>
              <input type="range" min={-180} max={200} step={5} value={focalLen} onChange={(e) => { const v = Number(e.target.value); setFocalLen(Math.abs(v) < 25 ? 30 : v); }} />
            </label>
            <label className="wb-field">
              <span>Object Distance d_o ({objDist} px)</span>
              <input type="range" min={60} max={320} step={5} value={objDist} onChange={(e) => setObjDist(Number(e.target.value))} />
            </label>
          </>
        ) : (
          <label className="wb-field">
            <span>Incident Ray Angle ({prismAngle}°)</span>
            <input type="range" min={5} max={45} value={prismAngle} onChange={(e) => setPrismAngle(Number(e.target.value))} />
          </label>
        )}
      </aside>
    </div>
  );
};

export const ThermoGasPanel: React.FC<{ running: boolean }> = ({ running }) => {
  const [tempK, setTempK] = useState<number>(300);
  const [molarMass, setMolarMass] = useState<number>(28);
  const [bins, setBins] = useState<number[]>(new Array(14).fill(0));
  const gasRef = useRef<GasParticle[]>(createGasParticles(72, 370, 360, 42));
  const gasCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const histCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const gc = gasCanvasRef.current;
      const gCtx = gc?.getContext('2d');
      const hc = histCanvasRef.current;
      const hCtx = hc?.getContext('2d');

      if (gc && gCtx) {
        const speeds = running ? stepGasParticles(gasRef.current, gc.width, gc.height, tempK, molarMass, 0.04) : gasRef.current.map((p) => Math.hypot(p.vx, p.vy));
        gCtx.fillStyle = '#070b14';
        gCtx.fillRect(0, 0, gc.width, gc.height);
        gasRef.current.forEach((p, idx) => {
          const spd = speeds[idx] || 0;
          const heat = Math.min(1, spd / 120);
          gCtx.fillStyle = `rgb(${Math.round(60 + heat * 195)}, ${Math.round(160 - heat * 70)}, ${Math.round(255 - heat * 190)})`;
          gCtx.beginPath();
          gCtx.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
          gCtx.fill();
        });

        // Bin live speeds
        const b = new Array(14).fill(0);
        speeds.forEach((s) => {
          const bi = Math.max(0, Math.min(13, Math.floor((s / 140) * 14)));
          b[bi]++;
        });
        setBins(b);
      }

      if (hc && hCtx) {
        const W = hc.width;
        const H = hc.height;
        hCtx.fillStyle = '#070b14';
        hCtx.fillRect(0, 0, W, H);
        const bw = (W - 30) / 14;
        const maxB = Math.max(12, ...bins);
        bins.forEach((count, i) => {
          const bh = (count / maxB) * (H - 45);
          hCtx.fillStyle = 'rgba(56,189,248,0.65)';
          hCtx.fillRect(15 + i * bw, H - 25 - bh, bw - 3, bh);
        });
        // Theoretical 2D Maxwell-Boltzmann envelope
        const vPeak = 32 * Math.sqrt(tempK / (300 * (molarMass / 28)));
        hCtx.strokeStyle = '#facc15';
        hCtx.lineWidth = 2.4;
        hCtx.beginPath();
        for (let px = 0; px < W - 30; px += 4) {
          const v = (px / (W - 30)) * 140;
          const f = (v / (vPeak * vPeak)) * Math.exp(-(v * v) / (2 * vPeak * vPeak));
          const maxF = 1 / (vPeak * Math.E ** 0.5);
          const py = H - 25 - Math.min(1, f / Math.max(1e-6, maxF)) * (H - 50);
          if (px === 0) hCtx.moveTo(15 + px, py);
          else hCtx.lineTo(15 + px, py);
        }
        hCtx.stroke();
      }
      raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [running, tempK, molarMass, bins]);

  return (
    <div className="wb-grid">
      <div className="wb-dual-canvas">
        <div className="wb-canvas-card">
          <div className="cl-bode-label">Elastic Hard-Sphere Chamber (72 Particles)</div>
          <canvas ref={gasCanvasRef} width={370} height={360} className="wb-canvas" />
        </div>
        <div className="wb-canvas-card">
          <div className="cl-bode-label">Live Speed Histogram vs Maxwell–Boltzmann</div>
          <canvas ref={histCanvasRef} width={370} height={360} className="wb-canvas" />
        </div>
      </div>

      <aside className="wb-controls-card">
        <h3><Flame size={15} /> Kinetic Gas Controls</h3>
        <label className="wb-field">
          <span>Temperature T ({tempK} K)</span>
          <input type="range" min={80} max={1200} step={20} value={tempK} onChange={(e) => setTempK(Number(e.target.value))} />
        </label>
        <label className="wb-field">
          <span>Gas Molecule Species</span>
          <select value={molarMass} onChange={(e) => setMolarMass(Number(e.target.value))}>
            <option value={4}>Helium (M = 4 g/mol, Fast)</option>
            <option value={28}>Nitrogen N₂ (M = 28 g/mol)</option>
            <option value={44}>CO₂ (M = 44 g/mol)</option>
            <option value={131}>Xenon (M = 131 g/mol, Slow)</option>
          </select>
        </label>
      </aside>
    </div>
  );
};
