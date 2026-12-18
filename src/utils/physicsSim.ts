/** Pure RK4 numerical solvers for Orbital Gravity, Projectile Drag, Pendulums, and 2D Wave Interference. */

export interface PlanetProfile {
  id: string;
  name: string;
  g: number; // m/s^2
  escapeKmS: number;
  color: string;
  muPx: number; // scaled gravitational parameter for canvas orbit units
}

export const PLANETS: PlanetProfile[] = [
  { id: 'earth', name: 'Earth (g = 9.81 m/s²)', g: 9.81, escapeKmS: 11.186, color: '#2563eb', muPx: 2.8e6 },
  { id: 'moon', name: 'Moon (g = 1.62 m/s²)', g: 1.62, escapeKmS: 2.38, color: '#94a3b8', muPx: 0.9e6 },
  { id: 'mars', name: 'Mars (g = 3.72 m/s²)', g: 3.72, escapeKmS: 5.03, color: '#ea580c', muPx: 1.5e6 },
  { id: 'jupiter', name: 'Jupiter (g = 24.79 m/s²)', g: 24.79, escapeKmS: 59.5, color: '#d97706', muPx: 5.4e6 },
];

export interface OrbitState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  crashed: boolean;
}

export interface ProjectileState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  t: number;
  landed: boolean;
}

export interface DoublePendulumState {
  theta1: number;
  theta2: number;
  omega1: number;
  omega2: number;
}

export interface SinglePendulumState {
  theta: number;
  omega: number;
  t: number;
}

function rk4StepVec(y: number[], dt: number, deriv: (s: number[], h: number) => number[]): number[] {
  const n = y.length;
  const k1 = deriv(y, 0);
  const y2 = y.map((v, i) => v + 0.5 * dt * k1[i]);
  const k2 = deriv(y2, 0.5 * dt);
  const y3 = y.map((v, i) => v + 0.5 * dt * k2[i]);
  const k3 = deriv(y3, 0.5 * dt);
  const y4 = y.map((v, i) => v + dt * k3[i]);
  const k4 = deriv(y4, dt);
  const out = new Array<number>(n);
  for (let i = 0; i < n; i++) {
    out[i] = y[i] + (dt / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]);
  }
  return out;
}

/** Integrate 2D Keplerian orbital motion with central body at origin (planetRadiusPx). */
export function stepRk4Orbit(
  st: OrbitState,
  mu: number,
  planetRadiusPx: number,
  dt: number
): OrbitState {
  if (st.crashed) return st;
  const deriv = (s: number[]): number[] => {
    const [x, y, vx, vy] = s;
    const r2 = Math.max(100, x * x + y * y);
    const invR3 = -mu / (r2 * Math.sqrt(r2));
    return [vx, vy, invR3 * x, invR3 * y];
  };
  const next = rk4StepVec([st.x, st.y, st.vx, st.vy], dt, deriv);
  const rNext = Math.hypot(next[0], next[1]);
  const crashed = rNext <= planetRadiusPx;
  return {
    x: crashed ? (next[0] / rNext) * planetRadiusPx : next[0],
    y: crashed ? (next[1] / rNext) * planetRadiusPx : next[1],
    vx: crashed ? 0 : next[2],
    vy: crashed ? 0 : next[3],
    crashed,
  };
}

/** Integrate atmospheric 2D projectile with quadratic air drag coefficient cd (1/m). */
export function stepRk4Projectile(
  st: ProjectileState,
  g: number,
  dragCoeff: number,
  dt: number
): ProjectileState {
  if (st.landed) return st;
  const deriv = (s: number[]): number[] => {
    const [, , vx, vy] = s;
    const speed = Math.hypot(vx, vy);
    const ax = -dragCoeff * speed * vx;
    const ay = -g - dragCoeff * speed * vy;
    return [vx, vy, ax, ay];
  };
  const next = rk4StepVec([st.x, st.y, st.vx, st.vy], dt, deriv);
  if (next[1] <= 0 && st.t > 0.02) {
    // Interpolate exact ground crossing y = 0
    const denom = Math.max(1e-6, st.y - next[1]);
    const frac = Math.max(0, Math.min(1, st.y / denom));
    return {
      x: st.x + (next[0] - st.x) * frac,
      y: 0,
      vx: next[2],
      vy: next[3],
      t: st.t + dt * frac,
      landed: true,
    };
  }
  return { x: next[0], y: Math.max(0, next[1]), vx: next[2], vy: next[3], t: st.t + dt, landed: false };
}

/** Exact Euler-Lagrange RK4 integration for chaotic double pendulum + total KE/PE energy. */
export function stepRk4DoublePendulum(
  st: DoublePendulumState,
  m1: number,
  m2: number,
  L1: number,
  L2: number,
  g: number,
  damping: number,
  dt: number
): DoublePendulumState {
  const deriv = (s: number[]): number[] => {
    const [th1, th2, w1, w2] = s;
    const delta = th1 - th2;
    const sinD = Math.sin(delta);
    const cosD = Math.cos(delta);
    const denBase = 2 * m1 + m2 - m2 * Math.cos(2 * delta);

    const num1 =
      -g * (2 * m1 + m2) * Math.sin(th1) -
      m2 * g * Math.sin(th1 - 2 * th2) -
      2 * sinD * m2 * (w2 * w2 * L2 + w1 * w1 * L1 * cosD);
    const a1 = num1 / (L1 * denBase) - damping * w1;

    const num2 =
      2 *
      sinD *
      (w1 * w1 * L1 * (m1 + m2) + g * (m1 + m2) * Math.cos(th1) + w2 * w2 * L2 * m2 * cosD);
    const a2 = num2 / (L2 * denBase) - damping * w2;

    return [w1, w2, a1, a2];
  };
  const next = rk4StepVec([st.theta1, st.theta2, st.omega1, st.omega2], dt, deriv);
  return { theta1: next[0], theta2: next[1], omega1: next[2], omega2: next[3] };
}

export function computeDoublePendulumEnergy(
  st: DoublePendulumState,
  m1: number,
  m2: number,
  L1: number,
  L2: number,
  g: number
): { ke: number; pe: number; total: number } {
  const y1 = -L1 * Math.cos(st.theta1);
  const y2 = y1 - L2 * Math.cos(st.theta2);
  const vx1 = L1 * st.omega1 * Math.cos(st.theta1);
  const vy1 = L1 * st.omega1 * Math.sin(st.theta1);
  const vx2 = vx1 + L2 * st.omega2 * Math.cos(st.theta2);
  const vy2 = vy1 + L2 * st.omega2 * Math.sin(st.theta2);

  const ke = 0.5 * m1 * (vx1 * vx1 + vy1 * vy1) + 0.5 * m2 * (vx2 * vx2 + vy2 * vy2);
  // Reference zero PE at lowest vertical hanging position (-L1 - L2)
  const pe = m1 * g * (y1 + L1 + L2) + m2 * g * (y2 + L1 + L2);
  return { ke, pe, total: ke + pe };
}

export function stepRk4DrivenPendulum(
  st: SinglePendulumState,
  L: number,
  g: number,
  damping: number,
  driveAmp: number,
  driveFreq: number,
  dt: number
): SinglePendulumState {
  const deriv = (s: number[], h: number): number[] => {
    const [th, w] = s;
    const torque = driveAmp * Math.cos(driveFreq * (st.t + h));
    const alpha = -(g / L) * Math.sin(th) - damping * w + torque;
    return [w, alpha];
  };
  const next = rk4StepVec([st.theta, st.omega], dt, deriv);
  return { theta: next[0], omega: next[1], t: st.t + dt };
}

/** Evaluate coherent wave amplitude + far-screen fringe intensity for 2D double-slit / point sources. */
export function computeWaveScreenProfile(
  mode: 'slits' | 'sources' | 'doppler',
  wavelengthPx: number,
  separationPx: number,
  freqHz: number,
  timeS: number,
  width: number,
  height: number
): number[] {
  const k = (2 * Math.PI) / Math.max(8, wavelengthPx);
  const omega = 2 * Math.PI * freqHz;
  const sX = mode === 'slits' ? Math.round(width * 0.25) : Math.round(width * 0.24);
  const yMid = height * 0.5;
  const s1y = yMid - separationPx * 0.5;
  const s2y = yMid + separationPx * 0.5;

  const profile: number[] = [];
  const screenX = width * 0.94;
  for (let y = 0; y < height; y += 2) {
    let re = 0;
    let im = 0;
    const sources: [number, number][] =
      mode === 'doppler'
        ? [[Math.max(12, Math.min(width - 12, sX + 45 * Math.sin(timeS * 1.4))), yMid]]
        : [
            [sX, s1y],
            [sX, s2y],
          ];
    for (const [sx, sy] of sources) {
      const r = Math.max(6, Math.hypot(screenX - sx, y - sy));
      const amp = 1.0 / Math.sqrt(r * 0.08);
      const ph = k * r - omega * timeS;
      re += amp * Math.cos(ph);
      im += amp * Math.sin(ph);
    }
    profile.push(re * re + im * im);
  }
  return profile;
}
