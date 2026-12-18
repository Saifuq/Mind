import React, { useCallback, useEffect, useRef, useState } from 'react';
import { MathText } from './MathText';
import {
  createSandGrains,
  evalChladniValue,
  HeatCellKind,
  HeatDiffusion2D,
  NavierStokes2D,
  SandGrain,
  stepSandGrains,
} from '../utils/pdeSolvers';

interface PdeFluidLabProps {
  darkMode: boolean;
}

type PdeMode = 'fluid' | 'heat' | 'chladni';
type FluidBrush = 'stir' | 'solid' | 'erase';
type FluidView = 'curl' | 'dye' | 'speed';

export const PdeFluidLab: React.FC<PdeFluidLabProps> = ({ darkMode }) => {
  const [mode, setMode] = useState<PdeMode>('fluid');
  const [running, setRunning] = useState(true);

  // Fluid state & parameters
  const [fluidView, setFluidView] = useState<FluidView>('curl');
  const [fluidBrush, setFluidBrush] = useState<FluidBrush>('solid');
  const [inflow, setInflow] = useState(0.95);
  const [viscosity, setViscosity] = useState(0.00012);
  const [fluidMetrics, setFluidMetrics] = useState({ maxSpeed: 0, maxVorticity: 0, totalDye: 0 });

  // Heat state & parameters
  const [heatBrush, setHeatBrush] = useState<HeatCellKind>('hot');
  const [alpha, setAlpha] = useState(0.2);
  const [heatStats, setHeatStats] = useState({ minT: -50, maxT: 100, meanT: 20 });

  // Chladni state & parameters
  const [modeM, setModeM] = useState(3);
  const [modeN, setModeN] = useState(5);
  const [antiSym, setAntiSym] = useState(true);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const offscreenRef = useRef<HTMLCanvasElement | null>(null);
  const fluidRef = useRef<NavierStokes2D>(new NavierStokes2D(68));
  const heatRef = useRef<HeatDiffusion2D>(new HeatDiffusion2D(64));
  const sandRef = useRef<SandGrain[]>(createSandGrains(2400));
  const pointerDownRef = useRef(false);
  const lastGridPtRef = useRef<{ x: number; y: number } | null>(null);
  const frameRef = useRef(0);

  const resetFluidPreset = useCallback((preset: 'cylinder' | 'airfoil' | 'double' | 'empty') => {
    fluidRef.current.loadObstaclePreset(preset);
    // Warm up wind tunnel 28 frames so initial view already shows rich streamlines
    for (let i = 0; i < 28; i++) {
      fluidRef.current.step(0.08, viscosity, inflow, i);
    }
    setFluidMetrics(fluidRef.current.getMetrics());
  }, [inflow, viscosity]);

  const resetHeatPreset = useCallback((preset: 'dipole' | 'ring' | 'chamber') => {
    heatRef.current.loadPreset(preset);
    heatRef.current.step(alpha, 12);
    setHeatStats(heatRef.current.getStats());
  }, [alpha]);

  const shakeSand = useCallback(() => {
    sandRef.current = createSandGrains(2400);
  }, []);

  // Warm up on initial mount so fluid isn't blank on first paint
  useEffect(() => {
    for (let i = 0; i < 30; i++) {
      fluidRef.current.step(0.08, 0.00012, 0.95, i);
    }
    heatRef.current.step(0.2, 16);
    setFluidMetrics(fluidRef.current.getMetrics());
    setHeatStats(heatRef.current.getStats());
  }, []);

  const drawFrame = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = canvas.width;
    const H = canvas.height;

    if (mode === 'fluid') {
      const sim = fluidRef.current;
      const n = sim.n;
      const img = ctx.createImageData(n, n);
      const data = img.data;

      for (let y = 0; y < n; y++) {
        for (let x = 0; x < n; x++) {
          const i = y * n + x;
          const pIdx = i * 4;
          if (sim.solid[i]) {
            data[pIdx] = darkMode ? 55 : 42;
            data[pIdx + 1] = darkMode ? 65 : 52;
            data[pIdx + 2] = darkMode ? 81 : 68;
            data[pIdx + 3] = 255;
            continue;
          }

          if (fluidView === 'curl') {
            const c = Math.max(-1, Math.min(1, sim.curl[i] * 0.42));
            const dyeBoost = Math.min(1, sim.dye[i] * 0.55);
            const base = darkMode ? 12 : 244;
            if (c >= 0) {
              // Counter-clockwise positive curl -> warm coral/amber + dye brightness
              data[pIdx] = Math.round(Math.min(255, (darkMode ? 22 : 235) + c * 225 + dyeBoost * 35));
              data[pIdx + 1] = Math.round(Math.min(255, (darkMode ? 28 : 232) + c * 115 + dyeBoost * 45));
              data[pIdx + 2] = Math.round(Math.min(255, base - c * (darkMode ? 0 : 120) + dyeBoost * 65));
            } else {
              // Clockwise negative curl -> electric cyan/cobalt
              const ac = -c;
              data[pIdx] = Math.round(Math.max(10, (darkMode ? 15 : 238) - ac * (darkMode ? 5 : 170) + dyeBoost * 18));
              data[pIdx + 1] = Math.round(Math.min(255, (darkMode ? 32 : 240) + ac * 145 - (darkMode ? 0 : ac * 40) + dyeBoost * 38));
              data[pIdx + 2] = Math.round(Math.min(255, (darkMode ? 48 : 248) + ac * 200));
            }
            data[pIdx + 3] = 255;
          } else if (fluidView === 'dye') {
            const d = Math.max(0, Math.min(1.4, sim.dye[i]));
            const spd = Math.min(1, Math.hypot(sim.vx[i], sim.vy[i]) * 0.65);
            if (darkMode) {
              data[pIdx] = Math.round(Math.min(255, 14 + d * 170));
              data[pIdx + 1] = Math.round(Math.min(255, 18 + d * 125 + spd * 45));
              data[pIdx + 2] = Math.round(Math.min(255, 34 + d * 210 + spd * 35));
            } else {
              data[pIdx] = Math.round(Math.max(12, 248 - d * 170));
              data[pIdx + 1] = Math.round(Math.max(24, 250 - d * 120 + spd * 25));
              data[pIdx + 2] = Math.round(Math.max(60, 252 - d * 15));
            }
            data[pIdx + 3] = 255;
          } else {
            const spd = Math.min(1, Math.hypot(sim.vx[i], sim.vy[i]) * 0.9);
            data[pIdx] = Math.round(18 + spd * 225);
            data[pIdx + 1] = Math.round(28 + Math.sin(spd * Math.PI) * 195);
            data[pIdx + 2] = Math.round(90 + (1 - spd) * 155);
            data[pIdx + 3] = 255;
          }
        }
      }

      if (!offscreenRef.current) offscreenRef.current = document.createElement('canvas');
      const offscreen = offscreenRef.current;
      if (offscreen.width !== n || offscreen.height !== n) {
        offscreen.width = n;
        offscreen.height = n;
      }
      const octx = offscreen.getContext('2d');
      if (octx) {
        octx.putImageData(img, 0, 0);
        ctx.imageSmoothingEnabled = true;
        ctx.clearRect(0, 0, W, H);
        ctx.drawImage(offscreen, 0, 0, W, H);
      }

      // Draw sparse clean velocity vectors
      ctx.strokeStyle = darkMode ? 'rgba(255,255,255,0.22)' : 'rgba(15,23,42,0.22)';
      ctx.lineWidth = 1;
      const stepCell = 6;
      const cellW = W / n;
      const cellH = H / n;
      ctx.beginPath();
      for (let y = 3; y < n - 3; y += stepCell) {
        for (let x = 3; x < n - 3; x += stepCell) {
          const i = y * n + x;
          if (sim.solid[i]) continue;
          const cx = (x + 0.5) * cellW;
          const cy = (y + 0.5) * cellH;
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx + sim.vx[i] * 14, cy + sim.vy[i] * 14);
        }
      }
      ctx.stroke();
    } else if (mode === 'heat') {
      const sim = heatRef.current;
      const n = sim.n;
      const img = ctx.createImageData(n, n);
      const data = img.data;
      for (let i = 0; i < n * n; i++) {
        const pIdx = i * 4;
        if (sim.kind[i] === 2) {
          data[pIdx] = 100;
          data[pIdx + 1] = 116;
          data[pIdx + 2] = 139;
          data[pIdx + 3] = 255;
          continue;
        }
        // Normalize [-50, 100] -> [0, 1]
        const u = Math.max(0, Math.min(1, (sim.temp[i] + 50) / 150));
        let r = 0;
        let g = 0;
        let b = 0;
        if (u < 0.35) {
          const k = u / 0.35;
          r = 15 + k * 25;
          g = 75 + k * 140;
          b = 215 + k * 30;
        } else if (u < 0.68) {
          const k = (u - 0.35) / 0.33;
          r = 40 + k * 205;
          g = 215 - k * 35;
          b = 245 - k * 195;
        } else {
          const k = (u - 0.68) / 0.32;
          r = 245;
          g = 180 - k * 145;
          b = 50 - k * 35;
        }
        data[pIdx] = Math.round(r);
        data[pIdx + 1] = Math.round(g);
        data[pIdx + 2] = Math.round(b);
        data[pIdx + 3] = 255;
      }
      if (!offscreenRef.current) offscreenRef.current = document.createElement('canvas');
      const off = offscreenRef.current;
      if (off.width !== n || off.height !== n) {
        off.width = n;
        off.height = n;
      }
      const octx = off.getContext('2d');
      if (octx) {
        octx.putImageData(img, 0, 0);
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(off, 0, 0, W, H);
      }
    } else {
      // Chladni acoustic resonance plate
      const res = 110;
      const bSign = antiSym ? -1 : 1;
      const img = ctx.createImageData(res, res);
      const data = img.data;
      for (let py = 0; py < res; py++) {
        const yNorm = (py / (res - 1)) * 2 - 1;
        for (let px = 0; px < res; px++) {
          const xNorm = (px / (res - 1)) * 2 - 1;
          const z = evalChladniValue(xNorm, yNorm, modeM, modeN, 1, bSign);
          const mag = Math.min(1, Math.abs(z) * 0.55);
          const pIdx = (py * res + px) * 4;
          if (darkMode) {
            data[pIdx] = Math.round(16 + (z > 0 ? mag * 140 : mag * 25));
            data[pIdx + 1] = Math.round(20 + mag * 75);
            data[pIdx + 2] = Math.round(35 + (z < 0 ? mag * 165 : mag * 40));
          } else {
            data[pIdx] = Math.round(244 - (z < 0 ? mag * 120 : mag * 15));
            data[pIdx + 1] = Math.round(244 - mag * 80);
            data[pIdx + 2] = Math.round(250 - (z > 0 ? mag * 130 : mag * 15));
          }
          data[pIdx + 3] = 255;
        }
      }
      if (!offscreenRef.current) offscreenRef.current = document.createElement('canvas');
      const off = offscreenRef.current;
      if (off.width !== res || off.height !== res) {
        off.width = res;
        off.height = res;
      }
      const octx = off.getContext('2d');
      if (octx) {
        octx.putImageData(img, 0, 0);
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(off, 0, 0, W, H);
      }

      // Draw Chladni sand particles collecting along nodal ridges
      ctx.fillStyle = darkMode ? '#fef08a' : '#1e293b';
      const grains = sandRef.current;
      for (let i = 0; i < grains.length; i++) {
        const sx = (grains[i].x * 0.5 + 0.5) * W;
        const sy = (grains[i].y * 0.5 + 0.5) * H;
        ctx.fillRect(sx - 1, sy - 1, 2.2, 2.2);
      }
    }
  }, [antiSym, darkMode, fluidView, mode, modeM, modeN]);

  useEffect(() => {
    let rafId = 0;
    const loop = () => {
      frameRef.current += 1;
      if (running) {
        if (mode === 'fluid') {
          fluidRef.current.step(0.08, viscosity, inflow, frameRef.current);
          if (frameRef.current % 10 === 0) {
            setFluidMetrics(fluidRef.current.getMetrics());
          }
        } else if (mode === 'heat') {
          heatRef.current.step(alpha, 4);
          if (frameRef.current % 12 === 0) {
            setHeatStats(heatRef.current.getStats());
          }
        } else {
          stepSandGrains(sandRef.current, modeM, modeN, 1, antiSym ? -1 : 1, 1);
        }
      }
      drawFrame();
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [alpha, antiSym, drawFrame, inflow, mode, modeM, modeN, running, viscosity]);

  const applyCanvasBrush = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const u = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const v = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));

    if (mode === 'fluid') {
      const n = fluidRef.current.n;
      const gx = u * (n - 1);
      const gy = v * (n - 1);
      if (fluidBrush === 'solid') {
        fluidRef.current.paintDisk(Math.round(gx), Math.round(gy), 3.4, true);
      } else if (fluidBrush === 'erase') {
        fluidRef.current.paintDisk(Math.round(gx), Math.round(gy), 4.2, false);
      } else {
        const prev = lastGridPtRef.current;
        const dvx = prev ? (gx - prev.x) * 0.48 : 0.4;
        const dvy = prev ? (gy - prev.y) * 0.48 : 0;
        fluidRef.current.addImpulse(gx, gy, dvx, dvy, 1.35, 4);
      }
      lastGridPtRef.current = { x: gx, y: gy };
      setFluidMetrics(fluidRef.current.getMetrics());
    } else if (mode === 'heat') {
      const n = heatRef.current.n;
      heatRef.current.paintCell(Math.round(u * (n - 1)), Math.round(v * (n - 1)), 3.2, heatBrush);
      setHeatStats(heatRef.current.getStats());
    } else {
      // Chladni click perturbs local sand near cursor
      const cx = u * 2 - 1;
      const cy = v * 2 - 1;
      for (const g of sandRef.current) {
        if (Math.hypot(g.x - cx, g.y - cy) < 0.25) {
          g.x = Math.max(-0.98, Math.min(0.98, g.x + (Math.random() - 0.5) * 0.28));
          g.y = Math.max(-0.98, Math.min(0.98, g.y + (Math.random() - 0.5) * 0.28));
        }
      }
    }
  };

  return (
    <section className="topic-page" style={{ animation: 'fadeIn 0.25s ease' }}>
      <div className="topic-hero-banner" style={{ borderLeft: '4px solid #0ea5e9' }}>
        <div>
          <span className="topic-category-label" style={{ color: '#0ea5e9' }}>
            Computational Fluid Dynamics &amp; Continuum PDEs
          </span>
          <h1 className="topic-title-main">Real-Time PDE &amp; Fluid Dynamics Lab</h1>
          <p className="topic-subtitle-text">
            Paint wind-tunnel obstacles to shed Karman vortex streets in 2D Navier-Stokes flow, sculpt heat sources against adiabatic walls, or excite vibrating Chladni eigenmodes.
          </p>
        </div>
        <div className="topic-header-actions" style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            className={`filter-pill ${mode === 'fluid' ? 'active' : ''}`}
            onClick={() => setMode('fluid')}
          >
            Navier-Stokes Wind Tunnel
          </button>
          <button
            type="button"
            className={`filter-pill ${mode === 'heat' ? 'active' : ''}`}
            onClick={() => setMode('heat')}
          >
            2D Heat Diffusion
          </button>
          <button
            type="button"
            className={`filter-pill ${mode === 'chladni' ? 'active' : ''}`}
            onClick={() => setMode('chladni')}
          >
            Chladni Eigenmodes
          </button>
          <button type="button" className="btn-secondary-sm" onClick={() => setRunning((r) => !r)}>
            {running ? 'Pause Solver' : 'Resume Solver'}
          </button>
        </div>
      </div>

      <div className="frontier-two-col">
        <div className="canvas-stage-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', flexWrap: 'wrap', gap: '8px' }}>
            <strong style={{ fontSize: '0.95rem' }}>
              {mode === 'fluid' && '2D Incompressible Vortex Tunnel (Click & Drag on Canvas)'}
              {mode === 'heat' && '2D Parabolic Heat Chamber (Click & Drag Brush)'}
              {mode === 'chladni' && `Chladni Resonance Mode (${modeM}, ${modeN}) — Click to Disturb Sand`}
            </strong>
            {mode === 'fluid' && (
              <div style={{ display: 'flex', gap: '6px' }}>
                {(['curl', 'dye', 'speed'] as FluidView[]).map((v) => (
                  <button
                    key={v}
                    type="button"
                    className={`filter-pill ${fluidView === v ? 'active' : ''}`}
                    onClick={() => setFluidView(v)}
                  >
                    {v === 'curl' ? 'Curl ∇×u' : v === 'dye' ? 'Dye Plume' : 'Speed |u|'}
                  </button>
                ))}
              </div>
            )}
          </div>

          <canvas
            ref={canvasRef}
            width={560}
            height={420}
            onPointerDown={(e) => {
              pointerDownRef.current = true;
              lastGridPtRef.current = null;
              applyCanvasBrush(e);
            }}
            onPointerMove={(e) => {
              if (pointerDownRef.current) applyCanvasBrush(e);
            }}
            onPointerUp={() => {
              pointerDownRef.current = false;
              lastGridPtRef.current = null;
            }}
            onPointerLeave={() => {
              pointerDownRef.current = false;
              lastGridPtRef.current = null;
            }}
            style={{
              width: '100%',
              height: 'auto',
              borderRadius: '10px',
              border: '1px solid var(--border)',
              cursor: 'crosshair',
              touchAction: 'none',
            }}
          />
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div className="pod-card" style={{ padding: '16px' }}>
            <h3 style={{ marginTop: 0, marginBottom: '10px', fontSize: '1rem' }}>Solver Controls &amp; Brushing</h3>
            {mode === 'fluid' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div>
                  <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', display: 'block', marginBottom: '6px' }}>
                    Canvas Brush Tool:
                  </span>
                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                    <button type="button" className={`filter-pill ${fluidBrush === 'solid' ? 'active' : ''}`} onClick={() => setFluidBrush('solid')}>
                      Paint Solid Wall
                    </button>
                    <button type="button" className={`filter-pill ${fluidBrush === 'stir' ? 'active' : ''}`} onClick={() => setFluidBrush('stir')}>
                      Inject Jet + Dye
                    </button>
                    <button type="button" className={`filter-pill ${fluidBrush === 'erase' ? 'active' : ''}`} onClick={() => setFluidBrush('erase')}>
                      Erase Obstacle
                    </button>
                  </div>
                </div>

                <div>
                  <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', display: 'block', marginBottom: '6px' }}>
                    Obstacle Presets:
                  </span>
                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                    <button type="button" className="btn-secondary-sm" onClick={() => resetFluidPreset('cylinder')}>Cylinder (Karman)</button>
                    <button type="button" className="btn-secondary-sm" onClick={() => resetFluidPreset('airfoil')}>NACA Airfoil</button>
                    <button type="button" className="btn-secondary-sm" onClick={() => resetFluidPreset('double')}>Twin Cylinders</button>
                    <button type="button" className="btn-secondary-sm" onClick={() => resetFluidPreset('empty')}>Open Tunnel</button>
                  </div>
                </div>

                <label style={{ fontSize: '0.85rem' }}>
                  Wind Inflow Speed: <strong>{inflow.toFixed(2)}</strong>
                  <input type="range" min={0} max={1.6} step={0.05} value={inflow} onChange={(e) => setInflow(Number(e.target.value))} style={{ width: '100%' }} />
                </label>

                <label style={{ fontSize: '0.85rem' }}>
                  Kinematic Viscosity ν: <strong>{viscosity.toFixed(5)}</strong>
                  <input type="range" min={0.00001} max={0.0012} step={0.00002} value={viscosity} onChange={(e) => setViscosity(Number(e.target.value))} style={{ width: '100%' }} />
                </label>

                <div className="kpi-grid-3">
                  <div className="kpi-chip"><span>Max |u|</span><strong>{fluidMetrics.maxSpeed}</strong></div>
                  <div className="kpi-chip"><span>Max Curl</span><strong>{fluidMetrics.maxVorticity}</strong></div>
                  <div className="kpi-chip"><span>Dye Mass</span><strong>{fluidMetrics.totalDye}</strong></div>
                </div>
              </div>
            )}

            {mode === 'heat' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div>
                  <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', display: 'block', marginBottom: '6px' }}>
                    Thermal Boundary Brush:
                  </span>
                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                    <button type="button" className={`filter-pill ${heatBrush === 'hot' ? 'active' : ''}`} onClick={() => setHeatBrush('hot')}>+100°C Heat Plate</button>
                    <button type="button" className={`filter-pill ${heatBrush === 'cold' ? 'active' : ''}`} onClick={() => setHeatBrush('cold')}>-50°C Cryo Sink</button>
                    <button type="button" className={`filter-pill ${heatBrush === 'insulator' ? 'active' : ''}`} onClick={() => setHeatBrush('insulator')}>Insulator Wall</button>
                    <button type="button" className={`filter-pill ${heatBrush === 'free' ? 'active' : ''}`} onClick={() => setHeatBrush('free')}>Erase Brush</button>
                  </div>
                </div>

                <div>
                  <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', display: 'block', marginBottom: '6px' }}>
                    Chamber Presets:
                  </span>
                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                    <button type="button" className="btn-secondary-sm" onClick={() => resetHeatPreset('dipole')}>Thermal Dipole + Slit</button>
                    <button type="button" className="btn-secondary-sm" onClick={() => resetHeatPreset('ring')}>Core &amp; Cooling Ring</button>
                    <button type="button" className="btn-secondary-sm" onClick={() => resetHeatPreset('chamber')}>Plate Gradient</button>
                  </div>
                </div>

                <label style={{ fontSize: '0.85rem' }}>
                  Thermal Diffusivity α (Courant Factor): <strong>{alpha.toFixed(2)}</strong>
                  <input type="range" min={0.02} max={0.24} step={0.01} value={alpha} onChange={(e) => setAlpha(Number(e.target.value))} style={{ width: '100%' }} />
                </label>

                <div className="kpi-grid-3">
                  <div className="kpi-chip"><span>Min T</span><strong>{heatStats.minT}°C</strong></div>
                  <div className="kpi-chip"><span>Mean T</span><strong>{heatStats.meanT}°C</strong></div>
                  <div className="kpi-chip"><span>Max T</span><strong>{heatStats.maxT}°C</strong></div>
                </div>
              </div>
            )}

            {mode === 'chladni' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <label style={{ fontSize: '0.85rem' }}>
                  Eigenmode Index m: <strong>{modeM}</strong>
                  <input type="range" min={1} max={8} step={1} value={modeM} onChange={(e) => { setModeM(Number(e.target.value)); }} style={{ width: '100%' }} />
                </label>
                <label style={{ fontSize: '0.85rem' }}>
                  Eigenmode Index n: <strong>{modeN}</strong>
                  <input type="range" min={1} max={8} step={1} value={modeN} onChange={(e) => { setModeN(Number(e.target.value)); }} style={{ width: '100%' }} />
                </label>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <button type="button" className={`filter-pill ${antiSym ? 'active' : ''}`} onClick={() => setAntiSym(true)}>
                    Antisymmetric (-)
                  </button>
                  <button type="button" className={`filter-pill ${!antiSym ? 'active' : ''}`} onClick={() => setAntiSym(false)}>
                    Symmetric (+)
                  </button>
                  <button type="button" className="btn-secondary-sm" onClick={shakeSand}>
                    Rescatter 2,400 Sand Grains
                  </button>
                </div>
                <div className="kpi-grid-3">
                  <div className="kpi-chip"><span>Chladni Mode</span><strong>({modeM}, {modeN})</strong></div>
                  <div className="kpi-chip"><span>Sand Grains</span><strong>2,400</strong></div>
                  <div className="kpi-chip"><span>Symmetry</span><strong>{antiSym ? 'a = -b' : 'a = +b'}</strong></div>
                </div>
              </div>
            )}
          </div>

          <div className="pod-card" style={{ padding: '16px' }}>
            <h3 style={{ marginTop: 0, marginBottom: '8px', fontSize: '0.96rem' }}>Governing Equation</h3>
            {mode === 'fluid' && (
              <div style={{ fontSize: '0.88rem', lineHeight: 1.55 }}>
                <MathText
                  latex="\frac{\partial \mathbf{u}}{\partial t} + (\mathbf{u}\cdot\nabla)\mathbf{u} = -\frac{1}{\rho}\nabla p + \nu \nabla^2\mathbf{u}, \qquad \nabla\cdot\mathbf{u}=0"
                  displayMode
                />
                <p style={{ color: 'var(--text-secondary)', marginBottom: 0 }}>
                  Solved live with semi-Lagrangian advection and Gauss-Seidel Hodge projection enforcing zero divergence and no-through-flow obstacle boundaries.
                </p>
              </div>
            )}
            {mode === 'heat' && (
              <div style={{ fontSize: '0.88rem', lineHeight: 1.55 }}>
                <MathText
                  latex="\frac{\partial u}{\partial t} = \alpha \nabla^2 u = \alpha \left(\frac{\partial^2 u}{\partial x^2} + \frac{\partial^2 u}{\partial y^2}\right)"
                  displayMode
                />
                <p style={{ color: 'var(--text-secondary)', marginBottom: 0 }}>
                  Equilibrium (<MathText latex="\partial u / \partial t = 0" />) solves Laplace's equation <MathText latex="\nabla^2 u = 0" /> with fixed Dirichlet plates and insulating Neumann walls.
                </p>
              </div>
            )}
            {mode === 'chladni' && (
              <div style={{ fontSize: '0.88rem', lineHeight: 1.55 }}>
                <MathText
                  latex={`Z(x,y) = \\cos(${modeN}\\pi x)\\cos(${modeM}\\pi y) ${antiSym ? '-' : '+'} \\cos(${modeM}\\pi x)\\cos(${modeN}\\pi y) = 0`}
                  displayMode
                />
                <p style={{ color: 'var(--text-secondary)', marginBottom: 0 }}>
                  Grains migrate away from high-amplitude antinodes and settle cleanly along stationary nodal lines (<MathText latex="Z=0" />).
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
