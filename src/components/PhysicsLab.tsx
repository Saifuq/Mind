import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Atom, Compass, Flame, Magnet, Orbit, Pause, Play, RotateCcw, Share2, Sparkles, Sun, Waves, Zap } from 'lucide-react';
import {
  PLANETS,
  computeDoublePendulumEnergy,
  computeWaveScreenProfile,
  stepRk4DoublePendulum,
  stepRk4DrivenPendulum,
  stepRk4Orbit,
  stepRk4Projectile,
  type DoublePendulumState,
  type OrbitState,
  type ProjectileState,
  type SinglePendulumState,
} from '../utils/physicsSim';
import {
  getThreeBodyPreset,
  stepThreeBodyRk4,
  traceSchwarzschildPhotonRays,
  type BodyState,
} from '../utils/physicsSimAdvanced';
import {
  EmCyclotronPanel,
  OpticsBenchPanel,
  QuantumTunnelingPanel,
  ThermoGasPanel,
} from './PhysicsAdvancedPanels';

interface PhysicsLabProps {
  onSolveInMind: (query: string) => void;
  onShareLink?: () => void;
}

type PhysicsTab = 'orbit' | 'pendulum' | 'wave' | 'em' | 'quantum' | 'optics' | 'thermo';

export const PhysicsLab: React.FC<PhysicsLabProps> = ({ onSolveInMind, onShareLink }) => {
  const [tab, setTab] = useState<PhysicsTab>('orbit');
  const [running, setRunning] = useState<boolean>(true);
  const [copiedShare, setCopiedShare] = useState<boolean>(false);

  // 1. Projectile / Orbit / 3-Body / Black Hole Lensing state
  const [gravityMode, setGravityMode] = useState<'orbit' | 'projectile' | 'threebody' | 'lensing'>('orbit');
  const [threeBodyKind, setThreeBodyKind] = useState<'figure8' | 'binary'>('figure8');
  const [lensRs, setLensRs] = useState<number>(38);
  const threeBodiesRef = useRef<BodyState[]>(getThreeBodyPreset('figure8'));
  const threeTrailsRef = useRef<{ x: number; y: number }[][]>([[], [], []]);
  const [planetIdx, setPlanetIdx] = useState<number>(0);
  const [v0, setV0] = useState<number>(142); // Orbit speed (px/s) or Projectile m/s (scaled)
  const [angleDeg, setAngleDeg] = useState<number>(45);
  const [dragCoeff, setDragCoeff] = useState<number>(0.008);
  const [orbitTrail, setOrbitTrail] = useState<{ x: number; y: number }[]>([]);
  const [orbitHud, setOrbitHud] = useState<{ speed: number; escSpeed: number; alt: number; status: string }>({
    speed: 142,
    escSpeed: 200,
    alt: 138,
    status: 'Elliptical Orbit',
  });
  const [projTrail, setProjTrail] = useState<{ x: number; y: number }[]>([]);
  const [projHud, setProjHud] = useState<{ range: number; peakY: number; vacuumRange: number; t: number }>({
    range: 0,
    peakY: 0,
    vacuumRange: 0,
    t: 0,
  });

  const orbitRef = useRef<OrbitState>({ x: 0, y: -138, vx: 142, vy: 0, crashed: false });
  const projRef = useRef<ProjectileState>({ x: 0, y: 0, vx: 30, vy: 30, t: 0, landed: false });
  const projPeakRef = useRef<number>(0);
  const orbitCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // 2. Double / Driven Pendulum state
  const [pendMode, setPendMode] = useState<'double' | 'driven'>('double');
  const [L1, setL1] = useState<number>(1.2);
  const [L2, setL2] = useState<number>(1.0);
  const [m1, setM1] = useState<number>(2.0);
  const [m2, setM2] = useState<number>(1.5);
  const [pendG, setPendG] = useState<number>(9.81);
  const [pendDamp, setPendDamp] = useState<number>(0.02);
  const [driveAmp, setDriveAmp] = useState<number>(1.8);
  const [theta1Init, setTheta1Init] = useState<number>(125);
  const [energyHud, setEnergyHud] = useState<{ ke: number; pe: number; total: number }>({ ke: 0, pe: 0, total: 0 });

  const dblRef = useRef<DoublePendulumState>({
    theta1: (125 * Math.PI) / 180,
    theta2: (95 * Math.PI) / 180,
    omega1: 0,
    omega2: 0,
  });
  const sglRef = useRef<SinglePendulumState>({ theta: (125 * Math.PI) / 180, omega: 0, t: 0 });
  const bobTrailRef = useRef<{ x: number; y: number }[]>([]);
  const phaseTrailRef = useRef<{ th: number; w: number }[]>([]);
  const pendCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const phaseCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // 3. 2D Wave & Double-Slit Interference state
  const [waveMode, setWaveMode] = useState<'slits' | 'sources' | 'doppler'>('slits');
  const [wavelength, setWavelength] = useState<number>(24);
  const [slitSep, setSlitSep] = useState<number>(58);
  const [waveFreq, setWaveFreq] = useState<number>(1.4);
  const waveCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const waveImgBufRef = useRef<HTMLCanvasElement | null>(null);
  const waveTimeRef = useRef<number>(0);

  const planet = PLANETS[planetIdx] || PLANETS[0];

  const resetOrbitOrProjectile = () => {
    const rad = (angleDeg * Math.PI) / 180;
    if (gravityMode === 'threebody') {
      threeBodiesRef.current = getThreeBodyPreset(threeBodyKind);
      threeTrailsRef.current = threeBodiesRef.current.map((b) => [{ x: b.x, y: b.y }]);
      return;
    }
    if (gravityMode === 'orbit') {
      const r0 = 138;
      // Launch tangential offset by angle from horizontal
      orbitRef.current = {
        x: 0,
        y: -r0,
        vx: v0 * Math.cos(rad - Math.PI / 4),
        vy: v0 * Math.sin(rad - Math.PI / 4),
        crashed: false,
      };
      setOrbitTrail([{ x: 0, y: -r0 }]);
    } else {
      const launchSpeed = Math.max(10, Math.min(90, v0 * 0.35));
      projRef.current = {
        x: 0,
        y: 0.1,
        vx: launchSpeed * Math.cos(rad),
        vy: launchSpeed * Math.sin(rad),
        t: 0,
        landed: false,
      };
      projPeakRef.current = 0;
      setProjTrail([{ x: 0, y: 0 }]);
    }
  };

  useEffect(() => {
    resetOrbitOrProjectile();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gravityMode, threeBodyKind, planetIdx, v0, angleDeg, dragCoeff]);

  const resetPendulum = () => {
    const th1 = (theta1Init * Math.PI) / 180;
    dblRef.current = { theta1: th1, theta2: th1 - 0.55, omega1: 0, omega2: 0 };
    sglRef.current = { theta: th1, omega: 0, t: 0 };
    bobTrailRef.current = [];
    phaseTrailRef.current = [];
  };

  useEffect(() => {
    resetPendulum();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendMode, theta1Init, L1, L2, m1, m2]);

  // Animation loop per active tab
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      if (tab === 'orbit') {
        const c = orbitCanvasRef.current;
        if (c) {
          const ctx = c.getContext('2d');
          const W = c.width;
          const H = c.height;
          if (running) {
            if (gravityMode === 'orbit') {
              for (let k = 0; k < 2; k++) {
                orbitRef.current = stepRk4Orbit(orbitRef.current, planet.muPx, 42, 0.012);
              }
              const s = orbitRef.current;
              setOrbitTrail((prev) => [...prev.slice(-360), { x: s.x, y: s.y }]);
              const r = Math.hypot(s.x, s.y);
              const spd = Math.hypot(s.vx, s.vy);
              const vEsc = Math.sqrt((2 * planet.muPx) / Math.max(42, r));
              const specificE = 0.5 * spd * spd - planet.muPx / Math.max(42, r);
              const status = s.crashed
                ? 'Surface Impact'
                : specificE >= 0
                  ? 'Hyperbolic Escape (> v_e)'
                  : 'Bound Kepler Orbit';
              setOrbitHud({ speed: spd, escSpeed: vEsc, alt: Math.max(0, r - 42), status });
            } else if (gravityMode === 'threebody') {
              for (let k = 0; k < 2; k++) {
                threeBodiesRef.current = stepThreeBodyRk4(threeBodiesRef.current, 0.006, threeBodyKind);
              }
              threeBodiesRef.current.forEach((b, idx) => {
                const tr = threeTrailsRef.current[idx] || [];
                tr.push({ x: b.x, y: b.y });
                if (tr.length > 260) tr.shift();
                threeTrailsRef.current[idx] = tr;
              });
            } else if (gravityMode === 'projectile') {
              for (let k = 0; k < 2; k++) {
                projRef.current = stepRk4Projectile(projRef.current, planet.g, dragCoeff, 0.025);
                if (projRef.current.y > projPeakRef.current) projPeakRef.current = projRef.current.y;
              }
              const s = projRef.current;
              setProjTrail((prev) => [...prev.slice(-320), { x: s.x, y: s.y }]);
              const launchSpeed = Math.max(10, Math.min(90, v0 * 0.35));
              const vacRng = (launchSpeed * launchSpeed * Math.sin((2 * angleDeg * Math.PI) / 180)) / planet.g;
              setProjHud({ range: s.x, peakY: projPeakRef.current, vacuumRange: vacRng, t: s.t });
            }
          }

          if (ctx) {
            ctx.fillStyle = '#070b14';
            ctx.fillRect(0, 0, W, H);
            ctx.strokeStyle = 'rgba(148,163,184,0.12)';
            ctx.lineWidth = 1;
            for (let gx = 40; gx < W; gx += 40) {
              ctx.beginPath();
              ctx.moveTo(gx, 0);
              ctx.lineTo(gx, H);
              ctx.stroke();
            }
            for (let gy = 40; gy < H; gy += 40) {
              ctx.beginPath();
              ctx.moveTo(0, gy);
              ctx.lineTo(W, gy);
              ctx.stroke();
            }

            if (gravityMode === 'orbit') {
              const cx = W / 2;
              const cy = H / 2;
              // Planet glow
              const grad = ctx.createRadialGradient(cx, cy, 8, cx, cy, 48);
              grad.addColorStop(0, planet.color);
              grad.addColorStop(1, 'rgba(37,99,235,0.08)');
              ctx.fillStyle = grad;
              ctx.beginPath();
              ctx.arc(cx, cy, 42, 0, Math.PI * 2);
              ctx.fill();
              ctx.strokeStyle = '#93c5fd';
              ctx.lineWidth = 1.6;
              ctx.stroke();

              // Trail
              ctx.strokeStyle = '#38bdf8';
              ctx.lineWidth = 2;
              ctx.beginPath();
              orbitTrail.forEach((pt, idx) => {
                if (idx === 0) ctx.moveTo(cx + pt.x, cy + pt.y);
                else ctx.lineTo(cx + pt.x, cy + pt.y);
              });
              ctx.stroke();

              // Satellite + velocity arrow
              const sat = orbitRef.current;
              ctx.fillStyle = '#facc15';
              ctx.beginPath();
              ctx.arc(cx + sat.x, cy + sat.y, 6.5, 0, Math.PI * 2);
              ctx.fill();
              ctx.strokeStyle = '#22c55e';
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.moveTo(cx + sat.x, cy + sat.y);
              ctx.lineTo(cx + sat.x + sat.vx * 0.25, cy + sat.y + sat.vy * 0.25);
              ctx.stroke();
            } else if (gravityMode === 'threebody') {
              const cx = W / 2;
              const cy = H / 2;
              threeBodiesRef.current.forEach((b, idx) => {
                const tr = threeTrailsRef.current[idx] || [];
                ctx.strokeStyle = b.color;
                ctx.lineWidth = 1.9;
                ctx.beginPath();
                tr.forEach((pt, pi) => {
                  if (pi === 0) ctx.moveTo(cx + pt.x, cy + pt.y);
                  else ctx.lineTo(cx + pt.x, cy + pt.y);
                });
                ctx.stroke();
                ctx.fillStyle = b.color;
                ctx.beginPath();
                ctx.arc(cx + b.x, cy + b.y, 4.5 + b.mass * 2.2, 0, Math.PI * 2);
                ctx.fill();
              });
            } else if (gravityMode === 'lensing') {
              const cx = W / 2;
              const cy = H / 2;
              // Photon sphere 1.5*rs dashed ring + Schwarzschild event horizon black disk
              ctx.strokeStyle = 'rgba(245,158,11,0.5)';
              ctx.setLineDash([5, 4]);
              ctx.beginPath();
              ctx.arc(cx, cy, lensRs * 1.5, 0, Math.PI * 2);
              ctx.stroke();
              ctx.setLineDash([]);

              const offsets = [-170, -135, -100, -72, -50, -32, 32, 50, 72, 100, 135, 170];
              const rays = traceSchwarzschildPhotonRays(lensRs, offsets);
              rays.forEach((r) => {
                ctx.strokeStyle = r.captured ? '#f43f5e' : '#facc15';
                ctx.lineWidth = 1.7;
                ctx.beginPath();
                r.pts.forEach(([rx, ry], idx) => {
                  if (idx === 0) ctx.moveTo(cx + rx, cy + ry);
                  else ctx.lineTo(cx + rx, cy + ry);
                });
                ctx.stroke();
              });

              ctx.fillStyle = '#020617';
              ctx.beginPath();
              ctx.arc(cx, cy, lensRs, 0, Math.PI * 2);
              ctx.fill();
              ctx.strokeStyle = '#f97316';
              ctx.lineWidth = 2.4;
              ctx.stroke();
            } else {
              // Atmospheric projectile
              const marginL = 44;
              const groundY = H - 36;
              const scale = Math.min(3.4, (W - 80) / Math.max(40, projHud.vacuumRange * 1.15));
              ctx.strokeStyle = '#334155';
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.moveTo(0, groundY);
              ctx.lineTo(W, groundY);
              ctx.stroke();

              // Dashed theoretical vacuum parabola
              const launchSpeed = Math.max(10, Math.min(90, v0 * 0.35));
              const rad = (angleDeg * Math.PI) / 180;
              const vx0 = launchSpeed * Math.cos(rad);
              const vy0 = launchSpeed * Math.sin(rad);
              const tTotal = Math.max(0.1, (2 * vy0) / planet.g);
              ctx.strokeStyle = 'rgba(148,163,184,0.45)';
              ctx.setLineDash([5, 5]);
              ctx.beginPath();
              for (let i = 0; i <= 50; i++) {
                const tt = (tTotal * i) / 50;
                const px = marginL + vx0 * tt * scale;
                const py = groundY - Math.max(0, vy0 * tt - 0.5 * planet.g * tt * tt) * scale;
                if (i === 0) ctx.moveTo(px, py);
                else ctx.lineTo(px, py);
              }
              ctx.stroke();
              ctx.setLineDash([]);

              // Dragged RK4 path
              ctx.strokeStyle = '#a78bfa';
              ctx.lineWidth = 2.6;
              ctx.beginPath();
              projTrail.forEach((pt, i) => {
                const px = marginL + pt.x * scale;
                const py = groundY - pt.y * scale;
                if (i === 0) ctx.moveTo(px, py);
                else ctx.lineTo(px, py);
              });
              ctx.stroke();

              const ps = projRef.current;
              ctx.fillStyle = '#f43f5e';
              ctx.beginPath();
              ctx.arc(marginL + ps.x * scale, groundY - ps.y * scale, 6, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }
      } else if (tab === 'pendulum') {
        const pc = pendCanvasRef.current;
        const phc = phaseCanvasRef.current;
        if (running) {
          if (pendMode === 'double') {
            for (let s = 0; s < 2; s++) {
              dblRef.current = stepRk4DoublePendulum(dblRef.current, m1, m2, L1, L2, pendG, pendDamp, 0.01);
            }
            const ds = dblRef.current;
            setEnergyHud(computeDoublePendulumEnergy(ds, m1, m2, L1, L2, pendG));
            phaseTrailRef.current.push({ th: ds.theta2, w: ds.omega2 });
            if (phaseTrailRef.current.length > 520) phaseTrailRef.current.shift();
          } else {
            for (let s = 0; s < 2; s++) {
              sglRef.current = stepRk4DrivenPendulum(sglRef.current, L1, pendG, pendDamp, driveAmp, 2.2, 0.012);
            }
            const ss = sglRef.current;
            const pe = m1 * pendG * L1 * (1 - Math.cos(ss.theta));
            const ke = 0.5 * m1 * (L1 * ss.omega) ** 2;
            setEnergyHud({ ke, pe, total: ke + pe });
            phaseTrailRef.current.push({ th: ss.theta, w: ss.omega });
            if (phaseTrailRef.current.length > 520) phaseTrailRef.current.shift();
          }
        }

        if (pc) {
          const ctx = pc.getContext('2d');
          const W = pc.width;
          const H = pc.height;
          if (ctx) {
            ctx.fillStyle = '#070b14';
            ctx.fillRect(0, 0, W, H);
            const ox = W / 2;
            const oy = 68;
            const pxScale = 76;

            if (pendMode === 'double') {
              const ds = dblRef.current;
              const x1 = ox + L1 * pxScale * Math.sin(ds.theta1);
              const y1 = oy + L1 * pxScale * Math.cos(ds.theta1);
              const x2 = x1 + L2 * pxScale * Math.sin(ds.theta2);
              const y2 = y1 + L2 * pxScale * Math.cos(ds.theta2);
              if (running) {
                bobTrailRef.current.push({ x: x2, y: y2 });
                if (bobTrailRef.current.length > 220) bobTrailRef.current.shift();
              }

              // Trail
              ctx.strokeStyle = 'rgba(56,189,248,0.55)';
              ctx.lineWidth = 1.8;
              ctx.beginPath();
              bobTrailRef.current.forEach((pt, i) => {
                if (i === 0) ctx.moveTo(pt.x, pt.y);
                else ctx.lineTo(pt.x, pt.y);
              });
              ctx.stroke();

              // Rods
              ctx.strokeStyle = '#cbd5e1';
              ctx.lineWidth = 2.6;
              ctx.beginPath();
              ctx.moveTo(ox, oy);
              ctx.lineTo(x1, y1);
              ctx.lineTo(x2, y2);
              ctx.stroke();

              ctx.fillStyle = '#94a3b8';
              ctx.beginPath();
              ctx.arc(ox, oy, 4.5, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = '#a78bfa';
              ctx.beginPath();
              ctx.arc(x1, y1, 7 + m1 * 2, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = '#22c55e';
              ctx.beginPath();
              ctx.arc(x2, y2, 7 + m2 * 2, 0, Math.PI * 2);
              ctx.fill();
            } else {
              const ss = sglRef.current;
              const x1 = ox + L1 * pxScale * 1.45 * Math.sin(ss.theta);
              const y1 = oy + L1 * pxScale * 1.45 * Math.cos(ss.theta);
              ctx.strokeStyle = '#cbd5e1';
              ctx.lineWidth = 3;
              ctx.beginPath();
              ctx.moveTo(ox, oy);
              ctx.lineTo(x1, y1);
              ctx.stroke();
              ctx.fillStyle = '#f59e0b';
              ctx.beginPath();
              ctx.arc(x1, y1, 12, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }

        if (phc) {
          const ctx = phc.getContext('2d');
          const W = phc.width;
          const H = phc.height;
          if (ctx) {
            ctx.fillStyle = '#070b14';
            ctx.fillRect(0, 0, W, H);
            ctx.strokeStyle = '#1e293b';
            ctx.beginPath();
            ctx.moveTo(0, H / 2);
            ctx.lineTo(W, H / 2);
            ctx.moveTo(W / 2, 0);
            ctx.lineTo(W / 2, H);
            ctx.stroke();

            ctx.strokeStyle = '#f43f5e';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            phaseTrailRef.current.forEach((p, idx) => {
              const wrapped = ((p.th + Math.PI) % (2 * Math.PI)) - Math.PI;
              const px = W / 2 + (wrapped / Math.PI) * (W * 0.44);
              const py = H / 2 - (p.w / 10) * (H * 0.42);
              if (idx === 0) ctx.moveTo(px, py);
              else {
                const prevW = ((phaseTrailRef.current[idx - 1].th + Math.PI) % (2 * Math.PI)) - Math.PI;
                if (Math.abs(wrapped - prevW) > 3.5) ctx.moveTo(px, py);
                else ctx.lineTo(px, py);
              }
            });
            ctx.stroke();
          }
        }
      } else if (tab === 'wave') {
        const wc = waveCanvasRef.current;
        if (wc) {
          if (running) waveTimeRef.current += 0.025;
          const t = waveTimeRef.current;
          const ctx = wc.getContext('2d');
          const W = wc.width;
          const H = wc.height;
          const simW = 190;
          const simH = 120;
          if (!waveImgBufRef.current) {
            const off = document.createElement('canvas');
            off.width = simW;
            off.height = simH;
            waveImgBufRef.current = off;
          }
          const off = waveImgBufRef.current;
          const offCtx = off.getContext('2d');
          if (ctx && offCtx) {
            const img = offCtx.createImageData(simW, simH);
            const data = img.data;
            const k = (2 * Math.PI) / Math.max(4, wavelength * 0.35);
            const omega = 2 * Math.PI * waveFreq;
            const wallX = Math.round(simW * 0.25);
            const yMid = simH * 0.5;
            const sep = slitSep * 0.32;
            const s1y = yMid - sep * 0.5;
            const s2y = yMid + sep * 0.5;

            for (let y = 0; y < simH; y++) {
              for (let x = 0; x < simW; x++) {
                const idx = (y * simW + x) * 4;
                if (waveMode === 'slits' && x >= wallX - 1 && x <= wallX + 1 && Math.abs(y - s1y) > 3.2 && Math.abs(y - s2y) > 3.2) {
                  data[idx] = 71;
                  data[idx + 1] = 85;
                  data[idx + 2] = 105;
                  data[idx + 3] = 255;
                  continue;
                }
                let psi = 0;
                if (waveMode === 'slits' && x < wallX - 1) {
                  psi = Math.sin(k * x - omega * t) * 0.9;
                } else if (waveMode === 'doppler') {
                  const sx = Math.max(8, Math.min(simW - 12, simW * 0.35 + 28 * Math.sin(t * 1.4)));
                  const r = Math.max(1.5, Math.hypot(x - sx, y - yMid));
                  psi = Math.sin(k * r - omega * t) / Math.sqrt(r * 0.16);
                } else {
                  const r1 = Math.max(1.5, Math.hypot(x - wallX, y - s1y));
                  const r2 = Math.max(1.5, Math.hypot(x - wallX, y - s2y));
                  psi = 0.7 * (Math.sin(k * r1 - omega * t) / Math.sqrt(r1 * 0.14) + Math.sin(k * r2 - omega * t) / Math.sqrt(r2 * 0.14));
                }
                const norm = Math.max(-1, Math.min(1, psi));
                data[idx] = norm > 0 ? Math.round(norm * 56) : Math.round(-norm * 190);
                data[idx + 1] = norm > 0 ? Math.round(norm * 200) : Math.round(-norm * 50);
                data[idx + 2] = norm > 0 ? Math.round(norm * 255) : Math.round(-norm * 120);
                data[idx + 3] = 255;
              }
            }
            offCtx.putImageData(img, 0, 0);
            ctx.drawImage(off, 0, 0, W - 92, H);

            // Draw right-edge interference intensity pattern I(y)
            const prof = computeWaveScreenProfile(waveMode, wavelength, slitSep, waveFreq, t, W - 92, H);
            const maxI = Math.max(0.5, ...prof);
            ctx.fillStyle = '#090e1a';
            ctx.fillRect(W - 92, 0, 92, H);
            ctx.strokeStyle = '#334155';
            ctx.beginPath();
            ctx.moveTo(W - 92, 0);
            ctx.lineTo(W - 92, H);
            ctx.stroke();

            ctx.strokeStyle = '#22c55e';
            ctx.lineWidth = 2;
            ctx.beginPath();
            prof.forEach((val, i) => {
              const px = W - 88 + (val / maxI) * 78;
              const py = i * 2;
              if (i === 0) ctx.moveTo(px, py);
              else ctx.lineTo(px, py);
            });
            ctx.stroke();
          }
        }
      }

      raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [tab, running, gravityMode, threeBodyKind, lensRs, planet, v0, angleDeg, dragCoeff, orbitTrail, projTrail, projHud.vacuumRange, pendMode, L1, L2, m1, m2, pendG, pendDamp, driveAmp, waveMode, wavelength, slitSep, waveFreq]);

  const totE = Math.max(1e-6, energyHud.total);
  const kePct = Math.min(100, Math.round((energyHud.ke / totE) * 100));
  const pePct = Math.max(0, 100 - kePct);

  const formulaQuery = useMemo(() => {
    if (tab === 'orbit') {
      if (gravityMode === 'lensing') return 'schwarzschild 10 solar masses';
      return gravityMode === 'orbit' || gravityMode === 'threebody'
        ? `escape velocity ${planet.id.charAt(0).toUpperCase() + planet.id.slice(1)}`
        : `projectile v=${Math.round(v0 * 0.35)} angle=${angleDeg}`;
    }
    if (tab === 'pendulum') return "y'' + 9*y = 0";
    if (tab === 'thermo') return 'carnot Tc=300 Th=600';
    return 'quantum well n=3';
  }, [tab, gravityMode, planet.id, v0, angleDeg]);

  return (
    <section className="workbench-shell" aria-label="Interactive Physics and Chaos Simulation Lab">
      <div className="workbench-header">
        <div className="workbench-title-group">
          <Atom size={20} className="wb-ico-emerald" />
          <div>
            <h2>Interactive Physics &amp; Chaos Simulation Lab</h2>
            <p>Real-time 4th-order Runge–Kutta (RK4) mechanics, Kepler orbits, strange phase attractors, and wave interference.</p>
          </div>
        </div>
        <div className="workbench-actions">
          <button type="button" className="cl-tool-btn" onClick={() => setRunning((r) => !r)}>
            {running ? <Pause size={14} /> : <Play size={14} />}
            <span>{running ? 'Pause' : 'Play'}</span>
          </button>
          <button
            type="button"
            className="cl-tool-btn"
            onClick={() => {
              if (tab === 'orbit') resetOrbitOrProjectile();
              else if (tab === 'pendulum') resetPendulum();
              else waveTimeRef.current = 0;
            }}
          >
            <RotateCcw size={14} />
            <span>Reset</span>
          </button>
          <button type="button" className="cl-solve-btn" onClick={() => onSolveInMind(formulaQuery)}>
            <Zap size={14} />
            <span>Solve in Mind</span>
          </button>
          {onShareLink && (
            <button
              type="button"
              className="cl-tool-btn"
              onClick={() => {
                onShareLink();
                setCopiedShare(true);
                window.setTimeout(() => setCopiedShare(false), 1800);
              }}
            >
              <Share2 size={14} />
              <span>{copiedShare ? 'Copied!' : 'Share'}</span>
            </button>
          )}
        </div>
      </div>

      <div className="wb-tabs">
        <button type="button" className={`wb-tab ${tab === 'orbit' ? 'active' : ''}`} onClick={() => setTab('orbit')}>
          <Orbit size={15} />
          <span>Gravity, 3-Body &amp; Black Hole</span>
        </button>
        <button type="button" className={`wb-tab ${tab === 'em' ? 'active' : ''}`} onClick={() => setTab('em')}>
          <Magnet size={15} />
          <span>E-Fields &amp; Cyclotron</span>
        </button>
        <button type="button" className={`wb-tab ${tab === 'quantum' ? 'active' : ''}`} onClick={() => setTab('quantum')}>
          <Sparkles size={15} />
          <span>Quantum Tunneling &amp; Orbitals</span>
        </button>
        <button type="button" className={`wb-tab ${tab === 'optics' ? 'active' : ''}`} onClick={() => setTab('optics')}>
          <Sun size={15} />
          <span>Optics &amp; Prism</span>
        </button>
        <button type="button" className={`wb-tab ${tab === 'thermo' ? 'active' : ''}`} onClick={() => setTab('thermo')}>
          <Flame size={15} />
          <span>Ideal Gas Kinetics</span>
        </button>
        <button type="button" className={`wb-tab ${tab === 'pendulum' ? 'active' : ''}`} onClick={() => setTab('pendulum')}>
          <Compass size={15} />
          <span>Pendulum &amp; Phase</span>
        </button>
        <button type="button" className={`wb-tab ${tab === 'wave' ? 'active' : ''}`} onClick={() => setTab('wave')}>
          <Waves size={15} />
          <span>2D Wave Tank</span>
        </button>
      </div>

      {tab === 'em' && <EmCyclotronPanel running={running} />}
      {tab === 'quantum' && <QuantumTunnelingPanel running={running} />}
      {tab === 'optics' && <OpticsBenchPanel />}
      {tab === 'thermo' && <ThermoGasPanel running={running} />}

      {tab === 'orbit' && (
        <div className="wb-grid">
          <div className="wb-canvas-card">
            <canvas ref={orbitCanvasRef} width={760} height={420} className="wb-canvas" />
            <div className="wb-hud mono">
              {gravityMode === 'orbit' ? (
                <>
                  <span>State: <strong>{orbitHud.status}</strong></span>
                  <span>v = {orbitHud.speed.toFixed(1)} | v_esc = {orbitHud.escSpeed.toFixed(1)}</span>
                  <span>Altitude = {orbitHud.alt.toFixed(1)} px</span>
                </>
              ) : gravityMode === 'threebody' ? (
                <span>Mutually interacting 3-Body RK4 system ({threeBodyKind === 'figure8' ? 'Figure-8 Choreography' : 'Binary Star + Exoplanet'})</span>
              ) : gravityMode === 'lensing' ? (
                <span>Schwarzschild r_s = {lensRs} px | Orange Ring = 1.5 r_s Photon Sphere | Red = Captured</span>
              ) : (
                <>
                  <span>Range = {projHud.range.toFixed(1)} m</span>
                  <span>Max Height = {projHud.peakY.toFixed(1)} m</span>
                  <span>Vacuum Ref = {projHud.vacuumRange.toFixed(1)} m</span>
                  <span>t = {projHud.t.toFixed(2)} s</span>
                </>
              )}
            </div>
          </div>

          <aside className="wb-controls-card">
            <h3>Sandbox Parameters</h3>
            <div className="wb-presets-row">
              {(['orbit', 'projectile', 'threebody', 'lensing'] as const).map((gm) => (
                <button
                  key={gm}
                  type="button"
                  className={`cl-mini-btn ${gravityMode === gm ? 'active' : ''}`}
                  onClick={() => setGravityMode(gm)}
                >
                  {gm === 'orbit' ? 'Kepler Orbit' : gm === 'projectile' ? 'Projectile' : gm === 'threebody' ? '3-Body' : 'Black Hole'}
                </button>
              ))}
            </div>
            {gravityMode === 'threebody' ? (
              <label className="wb-field">
                <span>N-Body Configuration</span>
                <select value={threeBodyKind} onChange={(e) => setThreeBodyKind(e.target.value as 'figure8' | 'binary')}>
                  <option value="figure8">Equal-Mass Figure-8 Orbit</option>
                  <option value="binary">Binary Star + Circumbinary Planet</option>
                </select>
              </label>
            ) : gravityMode === 'lensing' ? (
              <label className="wb-field">
                <span>Schwarzschild Radius r_s ({lensRs} px)</span>
                <input type="range" min={18} max={64} value={lensRs} onChange={(e) => setLensRs(Number(e.target.value))} />
              </label>
            ) : (
              <>
                <label className="wb-field">
                  <span>Celestial Body</span>
                  <select value={planetIdx} onChange={(e) => setPlanetIdx(Number(e.target.value))}>
                    {PLANETS.map((p, idx) => <option key={p.id} value={idx}>{p.name}</option>)}
                  </select>
                </label>
                <label className="wb-field">
                  <span>Initial Velocity ({gravityMode === 'orbit' ? `${v0} u/s` : `${Math.round(v0 * 0.35)} m/s`})</span>
                  <input type="range" min={60} max={240} value={v0} onChange={(e) => setV0(Number(e.target.value))} />
                </label>
                <label className="wb-field">
                  <span>Launch Angle ({angleDeg}°)</span>
                  <input type="range" min={10} max={85} value={angleDeg} onChange={(e) => setAngleDeg(Number(e.target.value))} />
                </label>
                {gravityMode === 'projectile' && (
                  <label className="wb-field">
                    <span>Air Drag Coefficient ({dragCoeff.toFixed(3)})</span>
                    <input type="range" min={0} max={0.04} step={0.002} value={dragCoeff} onChange={(e) => setDragCoeff(Number(e.target.value))} />
                  </label>
                )}
              </>
            )}
          </aside>
        </div>
      )}

      {tab === 'pendulum' && (
        <div className="wb-grid">
          <div className="wb-dual-canvas">
            <div className="wb-canvas-card">
              <div className="cl-bode-label">Real-Time RK4 Motion</div>
              <canvas ref={pendCanvasRef} width={380} height={370} className="wb-canvas" />
            </div>
            <div className="wb-canvas-card">
              <div className="cl-bode-label">Phase Portrait (θ vs θ̇)</div>
              <canvas ref={phaseCanvasRef} width={380} height={370} className="wb-canvas" />
            </div>
          </div>

          <aside className="wb-controls-card">
            <h3>Oscillator Controls</h3>
            <div className="wb-seg">
              <button type="button" className={pendMode === 'double' ? 'active' : ''} onClick={() => setPendMode('double')}>Double Chaos</button>
              <button type="button" className={pendMode === 'driven' ? 'active' : ''} onClick={() => setPendMode('driven')}>Driven Damped</button>
            </div>
            <label className="wb-field">
              <span>Initial Angle θ₁ ({theta1Init}°)</span>
              <input type="range" min={20} max={175} value={theta1Init} onChange={(e) => setTheta1Init(Number(e.target.value))} />
            </label>
            <label className="wb-field">
              <span>Rod Length L₁ ({L1.toFixed(2)} m)</span>
              <input type="range" min={0.5} max={1.8} step={0.1} value={L1} onChange={(e) => setL1(Number(e.target.value))} />
            </label>
            {pendMode === 'double' ? (
              <>
                <label className="wb-field">
                  <span>Rod Length L₂ ({L2.toFixed(2)} m)</span>
                  <input type="range" min={0.5} max={1.8} step={0.1} value={L2} onChange={(e) => setL2(Number(e.target.value))} />
                </label>
                <label className="wb-field">
                  <span>Bob Masses m₁ = {m1.toFixed(1)} kg, m₂ = {m2.toFixed(1)} kg</span>
                  <input type="range" min={0.5} max={4} step={0.5} value={m1} onChange={(e) => setM1(Number(e.target.value))} />
                  <input type="range" min={0.5} max={4} step={0.5} value={m2} onChange={(e) => setM2(Number(e.target.value))} />
                </label>
              </>
            ) : (
              <label className="wb-field">
                <span>Drive Torque Amplitude ({driveAmp.toFixed(1)})</span>
                <input type="range" min={0} max={5} step={0.2} value={driveAmp} onChange={(e) => setDriveAmp(Number(e.target.value))} />
              </label>
            )}
            <label className="wb-field">
              <span>Gravity ({pendG.toFixed(2)} m/s²)</span>
              <input type="range" min={1.6} max={25} step={0.2} value={pendG} onChange={(e) => setPendG(Number(e.target.value))} />
            </label>
            <label className="wb-field">
              <span>Friction Damping ({pendDamp.toFixed(3)})</span>
              <input type="range" min={0} max={0.12} step={0.005} value={pendDamp} onChange={(e) => setPendDamp(Number(e.target.value))} />
            </label>

            <div className="wb-energy-box mono">
              <div>Kinetic Energy: {energyHud.ke.toFixed(1)} J ({kePct}%)</div>
              <div>Potential Energy: {energyHud.pe.toFixed(1)} J ({pePct}%)</div>
              <div className="wb-energy-bar">
                <div className="wb-ke-fill" style={{ width: `${kePct}%` }} />
                <div className="wb-pe-fill" style={{ width: `${pePct}%` }} />
              </div>
            </div>
          </aside>
        </div>
      )}

      {tab === 'wave' && (
        <div className="wb-grid">
          <div className="wb-canvas-card">
            <canvas ref={waveCanvasRef} width={760} height={420} className="wb-canvas" />
            <div className="wb-hud mono">
              <span>λ = {wavelength} px</span>
              <span>Slit Separation d = {slitSep} px</span>
              <span>Right Edge: Live Fringe Intensity I(y)</span>
            </div>
          </div>

          <aside className="wb-controls-card">
            <h3>Wave Interference</h3>
            <div className="wb-seg">
              <button type="button" className={waveMode === 'slits' ? 'active' : ''} onClick={() => setWaveMode('slits')}>Double Slit</button>
              <button type="button" className={waveMode === 'sources' ? 'active' : ''} onClick={() => setWaveMode('sources')}>2 Sources</button>
              <button type="button" className={waveMode === 'doppler' ? 'active' : ''} onClick={() => setWaveMode('doppler')}>Doppler</button>
            </div>
            <label className="wb-field">
              <span>Wavelength λ ({wavelength} px)</span>
              <input type="range" min={12} max={56} value={wavelength} onChange={(e) => setWavelength(Number(e.target.value))} />
            </label>
            <label className="wb-field">
              <span>Slit Separation d ({slitSep} px)</span>
              <input type="range" min={20} max={140} value={slitSep} onChange={(e) => setSlitSep(Number(e.target.value))} />
            </label>
            <label className="wb-field">
              <span>Oscillation Frequency ({waveFreq.toFixed(1)} Hz)</span>
              <input type="range" min={0.5} max={3.0} step={0.1} value={waveFreq} onChange={(e) => setWaveFreq(Number(e.target.value))} />
            </label>
          </aside>
        </div>
      )}
    </section>
  );
};
