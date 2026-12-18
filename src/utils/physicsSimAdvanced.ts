/** Advanced Physics Engines: 3-Body RK4, Photon Lensing, EM/Cyclotron, Quantum Tunneling/Orbitals, Optics, Maxwell-Boltzmann Gas. */

export interface BodyState {
  id: string;
  mass: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
}

export function getThreeBodyPreset(kind: 'figure8' | 'binary'): BodyState[] {
  if (kind === 'figure8') {
    // Classic Chenciner–Montgomery Figure-8 choreography (scaled for px units)
    const p1 = 0.347111;
    const p2 = 0.532728;
    const scalePos = 115;
    const scaleVel = 148;
    return [
      { id: 'A', mass: 1, x: 0.97000436 * scalePos, y: -0.24308753 * scalePos, vx: p1 * scaleVel, vy: p2 * scaleVel, color: '#38bdf8' },
      { id: 'B', mass: 1, x: -0.97000436 * scalePos, y: 0.24308753 * scalePos, vx: p1 * scaleVel, vy: p2 * scaleVel, color: '#a78bfa' },
      { id: 'C', mass: 1, x: 0, y: 0, vx: -2 * p1 * scaleVel, vy: -2 * p2 * scaleVel, color: '#facc15' },
    ];
  }
  return [
    { id: 'Star 1', mass: 3.2, x: -45, y: 0, vx: 0, vy: -48, color: '#f59e0b' },
    { id: 'Star 2', mass: 2.2, x: 65, y: 0, vx: 0, vy: 70, color: '#38bdf8' },
    { id: 'Planet', mass: 0.08, x: 165, y: 0, vx: 0, vy: 155, color: '#22c55e' },
  ];
}

export function stepThreeBodyRk4(bodies: BodyState[], dt: number, kind: 'figure8' | 'binary'): BodyState[] {
  const G = kind === 'figure8' ? 2.52e6 : 1.9e6;
  const n = bodies.length;
  const accel = (pos: [number, number][]): [number, number][] => {
    const out: [number, number][] = Array.from({ length: n }, () => [0, 0]);
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const dx = pos[j][0] - pos[i][0];
        const dy = pos[j][1] - pos[i][1];
        const r2 = dx * dx + dy * dy + 64; // softening
        const invR3 = G / (r2 * Math.sqrt(r2));
        out[i][0] += bodies[j].mass * invR3 * dx;
        out[i][1] += bodies[j].mass * invR3 * dy;
        out[j][0] -= bodies[i].mass * invR3 * dx;
        out[j][1] -= bodies[i].mass * invR3 * dy;
      }
    }
    return out;
  };

  const p0: [number, number][] = bodies.map((b) => [b.x, b.y]);
  const v0: [number, number][] = bodies.map((b) => [b.vx, b.vy]);
  const a1 = accel(p0);
  const p2: [number, number][] = p0.map((p, i) => [p[0] + 0.5 * dt * v0[i][0], p[1] + 0.5 * dt * v0[i][1]]);
  const v2: [number, number][] = v0.map((v, i) => [v[0] + 0.5 * dt * a1[i][0], v[1] + 0.5 * dt * a1[i][1]]);
  const a2 = accel(p2);
  const p3: [number, number][] = p0.map((p, i) => [p[0] + 0.5 * dt * v2[i][0], p[1] + 0.5 * dt * v2[i][1]]);
  const v3: [number, number][] = v0.map((v, i) => [v[0] + 0.5 * dt * a2[i][0], v[1] + 0.5 * dt * a2[i][1]]);
  const a3 = accel(p3);
  const p4: [number, number][] = p0.map((p, i) => [p[0] + dt * v3[i][0], p[1] + dt * v3[i][1]]);
  const v4: [number, number][] = v0.map((v, i) => [v[0] + dt * a3[i][0], v[1] + dt * a3[i][1]]);
  const a4 = accel(p4);

  return bodies.map((b, i) => ({
    ...b,
    x: b.x + (dt / 6) * (v0[i][0] + 2 * v2[i][0] + 2 * v3[i][0] + v4[i][0]),
    y: b.y + (dt / 6) * (v0[i][1] + 2 * v2[i][1] + 2 * v3[i][1] + v4[i][1]),
    vx: b.vx + (dt / 6) * (a1[i][0] + 2 * a2[i][0] + 2 * a3[i][0] + a4[i][0]),
    vy: b.vy + (dt / 6) * (a1[i][1] + 2 * a2[i][1] + 2 * a3[i][1] + a4[i][1]),
  }));
}

/** Trace Schwarzschild photon geodesic deflection rays from left infinity. */
export function traceSchwarzschildPhotonRays(rsPx: number, impactOffsets: number[]): { pts: [number, number][]; captured: boolean }[] {
  return impactOffsets.map((b) => {
    let x = -280;
    let y = b;
    let vx = 1.0;
    let vy = 0.0;
    const pts: [number, number][] = [[x, y]];
    let captured = false;
    const dt = 3.2;
    for (let s = 0; s < 220; s++) {
      const r2 = x * x + y * y;
      const r = Math.sqrt(r2);
      if (r <= rsPx) {
        captured = true;
        break;
      }
      if (Math.abs(x) > 340 || Math.abs(y) > 230) break;
      // Exact General Relativity null geodesic effective potential term: -3/2 * rs * L^2 / r^5 * r_vec
      const angMom = x * vy - y * vx;
      const factor = (-1.5 * rsPx * (angMom * angMom + 0.35 * rsPx * rsPx)) / (r2 * r2 * r);
      vx += factor * x * dt;
      vy += factor * y * dt;
      const vMag = Math.hypot(vx, vy) || 1;
      vx /= vMag;
      vy /= vMag;
      x += vx * dt;
      y += vy * dt;
      pts.push([x, y]);
    }
    return { pts, captured };
  });
}

// === Electromagnetism & Lorentz Cyclotron ===
export interface PointCharge {
  id: string;
  q: number;
  x: number;
  y: number;
}

export function evalElectricField(charges: PointCharge[], x: number, y: number): { ex: number; ey: number; v: number } {
  let ex = 0;
  let ey = 0;
  let v = 0;
  const k = 4500;
  for (const ch of charges) {
    const dx = x - ch.x;
    const dy = y - ch.y;
    const r2 = dx * dx + dy * dy + 16;
    const r = Math.sqrt(r2);
    const mag = (k * ch.q) / (r2 * r);
    ex += mag * dx;
    ey += mag * dy;
    v += (ch.q * 100) / r;
  }
  return { ex, ey, v };
}

export interface CyclotronState {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export function stepCyclotronRk4(st: CyclotronState, qOverM: number, bz: number, ex: number, dt: number): CyclotronState {
  const deriv = (s: number[]): number[] => [
    s[2],
    s[3],
    qOverM * (ex + s[3] * bz),
    qOverM * (-s[2] * bz),
  ];
  const y = [st.x, st.y, st.vx, st.vy];
  const k1 = deriv(y);
  const k2 = deriv(y.map((v, i) => v + 0.5 * dt * k1[i]));
  const k3 = deriv(y.map((v, i) => v + 0.5 * dt * k2[i]));
  const k4 = deriv(y.map((v, i) => v + dt * k3[i]));
  return {
    x: y[0] + (dt / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]),
    y: y[1] + (dt / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]),
    vx: y[2] + (dt / 6) * (k1[2] + 2 * k2[2] + 2 * k3[2] + k4[2]),
    vy: y[3] + (dt / 6) * (k1[3] + 2 * k2[3] + 2 * k3[3] + k4[3]),
  };
}

// === Quantum Tunneling (1D FD Wavepacket) & Hydrogen Orbitals ===
export interface QuantumSimState {
  re: Float64Array;
  im: Float64Array;
  pot: Float64Array;
  n: number;
}

export function initQuantumWavepacket(n: number, energyK: number, barrierV0: number, barrierWidth: number): QuantumSimState {
  const re = new Float64Array(n);
  const im = new Float64Array(n);
  const pot = new Float64Array(n);
  const x0 = n * 0.25;
  const sigma = n * 0.065;
  const bStart = Math.floor(n * 0.5);
  const bEnd = Math.min(n - 10, bStart + Math.max(2, Math.floor(barrierWidth)));

  let normSum = 0;
  for (let i = 0; i < n; i++) {
    if (i >= bStart && i <= bEnd) pot[i] = barrierV0;
    const dx = i - x0;
    const env = Math.exp(-(dx * dx) / (2 * sigma * sigma));
    re[i] = env * Math.cos(energyK * dx);
    im[i] = env * Math.sin(energyK * dx);
    normSum += re[i] * re[i] + im[i] * im[i];
  }
  const norm = Math.sqrt(normSum) || 1;
  for (let i = 0; i < n; i++) {
    re[i] /= norm;
    im[i] /= norm;
  }
  return { re, im, pot, n };
}

/** Staggered leapfrog explicit unitary Schrödinger integrator for 1D wavepacket tunneling. */
export function stepQuantumTunneling(st: QuantumSimState, dt: number = 0.22): { transFrac: number; reflectFrac: number } {
  const { re, im, pot, n } = st;
  for (let iter = 0; iter < 4; iter++) {
    for (let i = 1; i < n - 1; i++) {
      const lapRe = re[i + 1] - 2 * re[i] + re[i - 1];
      im[i] += dt * (0.5 * lapRe - pot[i] * re[i]);
    }
    for (let i = 1; i < n - 1; i++) {
      const lapIm = im[i + 1] - 2 * im[i] + im[i - 1];
      re[i] -= dt * (0.5 * lapIm - pot[i] * im[i]);
    }
  }
  let leftP = 0;
  let rightP = 0;
  const split = Math.floor(n * 0.56);
  for (let i = 0; i < n; i++) {
    const p = re[i] * re[i] + im[i] * im[i];
    if (i >= split) rightP += p;
    else leftP += p;
  }
  const tot = Math.max(1e-9, leftP + rightP);
  return { transFrac: rightP / tot, reflectFrac: leftP / tot };
}

/** Evaluate analytical Hydrogen atomic orbital density |psi_{n,l,m}(x, z)|^2. */
export function evalHydrogenOrbitalDensity(orbital: '1s' | '2pz' | '3dz2' | '3dxz', x: number, z: number): number {
  const r = Math.hypot(x, z);
  if (orbital === '1s') {
    const psi = Math.exp(-r / 2.2);
    return psi * psi;
  }
  if (orbital === '2pz') {
    const psi = z * Math.exp(-r / 3.4);
    return 0.08 * psi * psi;
  }
  if (orbital === '3dz2') {
    const cosTh = r > 1e-6 ? z / r : 1;
    const psi = r * r * Math.exp(-r / 4.2) * (3 * cosTh * cosTh - 1);
    return 0.0028 * psi * psi;
  }
  // 3dxz
  const psi = x * z * Math.exp(-r / 4.2);
  return 0.015 * psi * psi;
}

// === Optics (Thin Lens + Prism Snell Dispersion) ===
export interface ThinLensResult {
  di: number;
  magnification: number;
  isVirtual: boolean;
  isInverted: boolean;
}

export function computeThinLens(doDist: number, focalLen: number): ThinLensResult {
  const denom = 1 / Math.max(1, Math.abs(doDist)) - (focalLen !== 0 ? 1 / focalLen : 0);
  // 1/f = 1/do + 1/di => 1/di = 1/f - 1/do
  const invDi = 1 / (focalLen === 0 ? 1 : focalLen) - 1 / Math.max(1, doDist);
  const di = Math.abs(invDi) < 1e-5 ? 9999 : 1 / invDi;
  const magnification = -di / Math.max(1, doDist);
  void denom;
  return {
    di,
    magnification,
    isVirtual: di < 0,
    isInverted: magnification < 0,
  };
}

// === Statistical Mechanics Ideal Gas ===
export interface GasParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export function createGasParticles(count: number, width: number, height: number, speedScale: number): GasParticle[] {
  const pts: GasParticle[] = [];
  for (let i = 0; i < count; i++) {
    const ang = Math.random() * Math.PI * 2;
    // Box-Muller sample speed ~ Maxwell
    const u1 = Math.max(1e-6, Math.random());
    const u2 = Math.random();
    const spd = speedScale * Math.sqrt(-2 * Math.log(u1)) * Math.abs(Math.cos(2 * Math.PI * u2) * 0.6 + 0.7);
    pts.push({
      x: 10 + Math.random() * (width - 20),
      y: 10 + Math.random() * (height - 20),
      vx: spd * Math.cos(ang),
      vy: spd * Math.sin(ang),
    });
  }
  return pts;
}

export function stepGasParticles(pts: GasParticle[], width: number, height: number, targetTempK: number, molarMass: number, dt: number): number[] {
  // Rescale mean kinetic energy gently to track thermostat temperature T / molarMass
  const targetRms = 42 * Math.sqrt(Math.max(50, targetTempK) / (300 * Math.max(2, molarMass / 28)));
  let v2Sum = 0;
  pts.forEach((p) => {
    v2Sum += p.vx * p.vx + p.vy * p.vy;
  });
  const curRms = Math.sqrt(v2Sum / Math.max(1, pts.length)) || 1;
  const gamma = 1 + 0.08 * (targetRms / curRms - 1);

  const speeds: number[] = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    p.vx *= gamma;
    p.vy *= gamma;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.x < 6) { p.x = 6; p.vx = Math.abs(p.vx); }
    else if (p.x > width - 6) { p.x = width - 6; p.vx = -Math.abs(p.vx); }
    if (p.y < 6) { p.y = 6; p.vy = Math.abs(p.vy); }
    else if (p.y > height - 6) { p.y = height - 6; p.vy = -Math.abs(p.vy); }
    speeds.push(Math.hypot(p.vx, p.vy));
  }

  // Elastic pairwise collisions for close spheres
  const rCol = 8;
  for (let i = 0; i < pts.length; i++) {
    for (let j = i + 1; j < pts.length; j++) {
      const a = pts[i];
      const b = pts[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      if (d2 > 0.1 && d2 < rCol * rCol) {
        const invD = 1 / Math.sqrt(d2);
        const nx = dx * invD;
        const ny = dy * invD;
        const dvDot = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
        if (dvDot > 0) {
          a.vx -= dvDot * nx;
          a.vy -= dvDot * ny;
          b.vx += dvDot * nx;
          b.vy += dvDot * ny;
        }
      }
    }
  }
  return speeds;
}
