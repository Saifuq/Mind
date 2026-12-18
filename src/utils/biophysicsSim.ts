/**
 * Computational Biophysics Solvers:
 * 1) Exact 4D Hodgkin-Huxley Action Potential Neuron Model (RK4)
 * 2) Gray-Scott 2D Reaction-Diffusion Turing Morphogenesis PDE
 */

export interface HhSimResult {
  t: number[];
  V: number[];
  m: number[];
  h: number[];
  n: number[];
  gNa: number[];
  gK: number[];
  spikeCount: number;
  firingHz: number;
  peakMv: number;
}

function safeExprel(u: number): number {
  if (Math.abs(u) < 1e-4) return 1 + u * 0.5 + (u * u) / 6;
  return u / Math.expm1(u);
}

function hhRates(V: number) {
  // Exact HH (1952) shifted to resting potential ~ -65 mV
  const an = 0.1 * safeExprel(-(V + 55) / 10);
  const bn = 0.125 * Math.exp(-(V + 65) / 80);
  const am = 1.0 * safeExprel(-(V + 40) / 10);
  const bm = 4.0 * Math.exp(-(V + 65) / 18);
  const ah = 0.07 * Math.exp(-(V + 65) / 20);
  const bh = 1.0 / (1.0 + Math.exp(-(V + 35) / 10));
  return { an, bn, am, bm, ah, bh };
}

export function simulateHodgkinHuxley(
  iStimMicroA = 10.0,
  pulseStartMs = 8.0,
  pulseEndMs = 52.0,
  gNaScale = 1.0,
  gKScale = 1.0,
): HhSimResult {
  const Cm = 1.0;
  const gNaMax = 120.0 * gNaScale;
  const gKMax = 36.0 * gKScale;
  const gL = 0.3;
  const eNa = 50.0;
  const eK = -77.0;
  const eL = -54.4;

  let V = -65.0;
  const r0 = hhRates(V);
  let m = r0.am / (r0.am + r0.bm);
  let h = r0.ah / (r0.ah + r0.bh);
  let n = r0.an / (r0.an + r0.bn);

  const tMax = 65.0;
  const dt = 0.025;
  const totalSteps = Math.round(tMax / dt);

  const tArr: number[] = [];
  const vArr: number[] = [];
  const mArr: number[] = [];
  const hArr: number[] = [];
  const nArr: number[] = [];
  const gNaArr: number[] = [];
  const gKArr: number[] = [];

  const deriv = (st: [number, number, number, number], iExt: number): [number, number, number, number] => {
    const [vv, mm, hh, nn] = st;
    const { an, bn, am, bm, ah, bh } = hhRates(vv);
    const iNa = gNaMax * mm * mm * mm * hh * (vv - eNa);
    const iK = gKMax * nn * nn * nn * nn * (vv - eK);
    const iLeak = gL * (vv - eL);
    return [
      (iExt - iNa - iK - iLeak) / Cm,
      am * (1 - mm) - bm * mm,
      ah * (1 - hh) - bh * hh,
      an * (1 - nn) - bn * nn,
    ];
  };

  let spikeCount = 0;
  let aboveZero = false;
  let peakMv = V;

  for (let s = 0; s <= totalSteps; s++) {
    const timeMs = s * dt;
    const iExt = timeMs >= pulseStartMs && timeMs <= pulseEndMs ? iStimMicroA : 0;

    if (V > 0 && !aboveZero) {
      spikeCount += 1;
      aboveZero = true;
    } else if (V < -15) {
      aboveZero = false;
    }
    if (V > peakMv) peakMv = V;

    if (s % 6 === 0) {
      tArr.push(Number(timeMs.toFixed(2)));
      vArr.push(Number(V.toFixed(3)));
      mArr.push(Number(m.toFixed(4)));
      hArr.push(Number(h.toFixed(4)));
      nArr.push(Number(n.toFixed(4)));
      gNaArr.push(Number((gNaMax * m * m * m * h).toFixed(2)));
      gKArr.push(Number((gKMax * n * n * n * n).toFixed(2)));
    }

    if (s < totalSteps) {
      const st: [number, number, number, number] = [V, m, h, n];
      const k1 = deriv(st, iExt);
      const k2 = deriv([st[0] + 0.5 * dt * k1[0], st[1] + 0.5 * dt * k1[1], st[2] + 0.5 * dt * k1[2], st[3] + 0.5 * dt * k1[3]], iExt);
      const k3 = deriv([st[0] + 0.5 * dt * k2[0], st[1] + 0.5 * dt * k2[1], st[2] + 0.5 * dt * k2[2], st[3] + 0.5 * dt * k2[3]], iExt);
      const k4 = deriv([st[0] + dt * k3[0], st[1] + dt * k3[1], st[2] + dt * k3[2], st[3] + dt * k3[3]], iExt);
      V += (dt / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]);
      m += (dt / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]);
      h += (dt / 6) * (k1[2] + 2 * k2[2] + 2 * k3[2] + k4[2]);
      n += (dt / 6) * (k1[3] + 2 * k2[3] + 2 * k3[3] + k4[3]);
    }
  }

  const stimDurSec = Math.max(1e-3, (pulseEndMs - pulseStartMs) / 1000);
  return {
    t: tArr,
    V: vArr,
    m: mArr,
    h: hArr,
    n: nArr,
    gNa: gNaArr,
    gK: gKArr,
    spikeCount,
    firingHz: Number((spikeCount / stimDurSec).toFixed(1)),
    peakMv: Number(peakMv.toFixed(1)),
  };
}

export interface MorphogenesisPreset {
  id: string;
  name: string;
  F: number;
  k: number;
}

export const TURING_PRESETS: MorphogenesisPreset[] = [
  { id: 'coral', name: 'Coral / Labyrinth Stripes', F: 0.0545, k: 0.062 },
  { id: 'mitosis', name: 'Cell Mitosis Droplets', F: 0.0367, k: 0.0649 },
  { id: 'spots', name: 'Turing Leopard Spots', F: 0.035, k: 0.065 },
  { id: 'waves', name: 'Spirals & Dynamic Pulses', F: 0.026, k: 0.051 },
];

export class GrayScott2D {
  readonly n: number;
  u: Float32Array;
  v: Float32Array;
  uNext: Float32Array;
  vNext: Float32Array;

  constructor(n = 68) {
    this.n = n;
    this.u = new Float32Array(n * n);
    this.v = new Float32Array(n * n);
    this.uNext = new Float32Array(n * n);
    this.vNext = new Float32Array(n * n);
    this.reset();
  }

  reset(): void {
    this.u.fill(1.0);
    this.v.fill(0.0);
    const n = this.n;
    const c = Math.floor(n / 2);
    // Asymmetric cluster seeds so patterns nucleate rapidly
    this.seedDisk(c, c, 5);
    this.seedDisk(Math.floor(n * 0.3), Math.floor(n * 0.35), 4);
    this.seedDisk(Math.floor(n * 0.7), Math.floor(n * 0.65), 4);
  }

  seedDisk(cx: number, cy: number, radius = 4): void {
    const n = this.n;
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        if (dx * dx + dy * dy > radius * radius) continue;
        const x = (cx + dx + n) % n;
        const y = (cy + dy + n) % n;
        const i = y * n + x;
        this.u[i] = 0.5;
        this.v[i] = 0.25 + (Math.sin(x * 0.7 + y * 0.5) * 0.05);
      }
    }
  }

  step(F: number, k: number, substeps = 8): void {
    const n = this.n;
    const Du = 0.16;
    const Dv = 0.08;
    const dt = 1.0;

    for (let s = 0; s < substeps; s++) {
      for (let y = 0; y < n; y++) {
        const yU = y === 0 ? n - 1 : y - 1;
        const yD = y === n - 1 ? 0 : y + 1;
        for (let x = 0; x < n; x++) {
          const xL = x === 0 ? n - 1 : x - 1;
          const xR = x === n - 1 ? 0 : x + 1;
          const i = y * n + x;
          const uv2 = this.u[i] * this.v[i] * this.v[i];

          // 9-point isotropic Laplacian
          const lapU =
            0.2 * (this.u[y * n + xL] + this.u[y * n + xR] + this.u[yU * n + x] + this.u[yD * n + x]) +
            0.05 * (this.u[yU * n + xL] + this.u[yU * n + xR] + this.u[yD * n + xL] + this.u[yD * n + xR]) -
            this.u[i];
          const lapV =
            0.2 * (this.v[y * n + xL] + this.v[y * n + xR] + this.v[yU * n + x] + this.v[yD * n + x]) +
            0.05 * (this.v[yU * n + xL] + this.v[yU * n + xR] + this.v[yD * n + xL] + this.v[yD * n + xR]) -
            this.v[i];

          const un = this.u[i] + (Du * lapU - uv2 + F * (1 - this.u[i])) * dt;
          const vn = this.v[i] + (Dv * lapV + uv2 - (F + k) * this.v[i]) * dt;
          this.uNext[i] = Math.max(0, Math.min(1, un));
          this.vNext[i] = Math.max(0, Math.min(1, vn));
        }
      }
      this.u.set(this.uNext);
      this.v.set(this.vNext);
    }
  }
}
