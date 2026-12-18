/**
 * Control Theory S-Plane Pole-Zero Engine:
 * - Polynomial reconstruction N(s)/D(s) with automatic complex conjugate pairing
 * - State-Space Companion-Form RK4 Step Response (supports zeros up to pole order)
 * - Log-swept Bode Magnitude (dB) + Unwrapped Phase (deg) & Full Nyquist Contour
 */

export interface SPlaneRoot {
  id: string;
  re: number;
  im: number; // >= 0 represented; if im > 0.08, conjugate (re, -im) is automatically included
}

export interface ControlAnalysisResult {
  allPoles: { re: number; im: number }[];
  allZeros: { re: number; im: number }[];
  numCoeffs: number[]; // descending powers [b_m, ..., b_0]
  denCoeffs: number[]; // descending powers [1, a_{n-1}, ..., a_0]
  isStable: boolean;
  dominantDamping: number | null;
  naturalFreq: number | null;
  overshootPct: number | null;
  settlingTime: number | null;
  stepT: number[];
  stepY: number[];
  bodeW: number[];
  bodeMagDb: number[];
  bodePhaseDeg: number[];
  nyquistRe: number[];
  nyquistIm: number[];
}

export interface ControlPreset {
  id: string;
  name: string;
  poles: SPlaneRoot[];
  zeros: SPlaneRoot[];
}

export const CONTROL_PRESETS: ControlPreset[] = [
  {
    id: 'underdamped',
    name: '2nd-Order Servo (Underdamped)',
    poles: [{ id: 'p1', re: -0.65, im: 2.8 }],
    zeros: [],
  },
  {
    id: 'critical',
    name: 'Critically Damped',
    poles: [
      { id: 'p1', re: -2.0, im: 0 },
      { id: 'p2', re: -2.1, im: 0 },
    ],
    zeros: [],
  },
  {
    id: 'lead_lag',
    name: 'Lead-Compensated + Zero',
    poles: [
      { id: 'p1', re: -1.1, im: 3.1 },
      { id: 'p2', re: -4.2, im: 0 },
    ],
    zeros: [{ id: 'z1', re: -1.4, im: 0 }],
  },
  {
    id: 'unstable',
    name: 'Right-Half Plane (Unstable)',
    poles: [{ id: 'p1', re: 0.28, im: 2.4 }],
    zeros: [],
  },
];

function expandRootsWithConjugates(roots: SPlaneRoot[]): { re: number; im: number }[] {
  const out: { re: number; im: number }[] = [];
  for (const r of roots) {
    if (Math.abs(r.im) > 0.08) {
      out.push({ re: r.re, im: Math.abs(r.im) });
      out.push({ re: r.re, im: -Math.abs(r.im) });
    } else {
      out.push({ re: r.re, im: 0 });
    }
  }
  return out;
}

function rootsToRealPoly(roots: { re: number; im: number }[]): number[] {
  // Multiply (s - r) factors into descending polynomial coefficients
  let poly: number[] = [1];
  let idx = 0;
  while (idx < roots.length) {
    const r = roots[idx];
    if (Math.abs(r.im) > 1e-6 && idx + 1 < roots.length && Math.abs(roots[idx + 1].re - r.re) < 1e-6 && Math.abs(roots[idx + 1].im + r.im) < 1e-6) {
      // (s - (re + i*im))(s - (re - i*im)) = s^2 - 2*re*s + (re^2 + im^2)
      const f = [1, -2 * r.re, r.re * r.re + r.im * r.im];
      const next = new Array(poly.length + 2).fill(0);
      for (let i = 0; i < poly.length; i++) {
        for (let j = 0; j < 3; j++) next[i + j] += poly[i] * f[j];
      }
      poly = next;
      idx += 2;
    } else {
      const f = [1, -r.re];
      const next = new Array(poly.length + 1).fill(0);
      for (let i = 0; i < poly.length; i++) {
        next[i] += poly[i] * f[0];
        next[i + 1] += poly[i] * f[1];
      }
      poly = next;
      idx += 1;
    }
  }
  return poly;
}

function evalComplexRational(
  poles: { re: number; im: number }[],
  zeros: { re: number; im: number }[],
  gain: number,
  w: number,
): { re: number; im: number } {
  let nr = gain;
  let ni = 0;
  for (const z of zeros) {
    const fr = -z.re;
    const fi = w - z.im;
    const tr = nr * fr - ni * fi;
    const ti = nr * fi + ni * fr;
    nr = tr;
    ni = ti;
  }
  let dr = 1;
  let di = 0;
  for (const p of poles) {
    const fr = -p.re;
    const fi = w - p.im;
    const tr = dr * fr - di * fi;
    const ti = dr * fi + di * fr;
    dr = tr;
    di = ti;
  }
  const denom = dr * dr + di * di + 1e-12;
  return {
    re: (nr * dr + ni * di) / denom,
    im: (ni * dr - nr * di) / denom,
  };
}

export function analyzeTransferFunction(polesInput: SPlaneRoot[], zerosInput: SPlaneRoot[]): ControlAnalysisResult {
  const safePolesInput = polesInput.length > 0 ? polesInput : [{ id: 'p_default', re: -1, im: 1 }];
  const allPoles = expandRootsWithConjugates(safePolesInput);
  const allZeros = expandRootsWithConjugates(zerosInput);

  // Enforce causal proper system in step sim if zeros exceed poles by padding extra fast poles or trimming
  const rawNum = rootsToRealPoly(allZeros);
  const denCoeffs = rootsToRealPoly(allPoles);

  const nOrder = denCoeffs.length - 1;
  // Unit-DC gain scaling when poles aren't at origin
  const dcDen = denCoeffs[denCoeffs.length - 1];
  const dcNum = rawNum[rawNum.length - 1];
  const gain = Math.abs(dcDen) > 1e-4 && Math.abs(dcNum) > 1e-4 ? Math.abs(dcDen / dcNum) : 1.0;
  const numCoeffs = rawNum.map((c) => c * gain);

  // Step response via Controllable Canonical Form + RK4
  const stepT: number[] = [];
  const stepY: number[] = [];
  const tMax = 10.0;
  const steps = 220;
  const dt = tMax / steps;

  // Pad or extract proper numerator: if deg(num) == deg(den), split b0 feedthrough
  let feedthrough = 0;
  const mDeg = numCoeffs.length - 1;
  const bStrict = new Array(nOrder).fill(0); // coeffs for s^{n-1} ... s^0
  if (mDeg <= nOrder) {
    if (mDeg === nOrder) {
      feedthrough = numCoeffs[0];
      for (let i = 1; i <= nOrder; i++) {
        bStrict[i - 1] = numCoeffs[i] - feedthrough * denCoeffs[i];
      }
    } else {
      const offset = nOrder - mDeg;
      for (let i = 0; i <= mDeg; i++) {
        bStrict[offset - 1 + i] = numCoeffs[i];
      }
    }
  } else {
    bStrict[nOrder - 1] = gain;
  }

  // State x = [x_0, ..., x_{n-1}] with x'_k = x_{k+1}, x'_{n-1} = u - sum_{k=0}^{n-1} a_{n-k}*x_k
  let state = new Array(nOrder).fill(0);
  const deriv = (st: number[]): number[] => {
    const out = new Array(nOrder).fill(0);
    for (let k = 0; k < nOrder - 1; k++) {
      out[k] = st[k + 1];
    }
    let last = 1.0; // u(t) = 1
    for (let k = 0; k < nOrder; k++) {
      last -= denCoeffs[nOrder - k] * st[k];
    }
    out[nOrder - 1] = last;
    return out;
  };

  for (let s = 0; s <= steps; s++) {
    const t = s * dt;
    stepT.push(Number(t.toFixed(3)));
    let y = feedthrough;
    for (let k = 0; k < nOrder; k++) {
      y += bStrict[nOrder - 1 - k] * state[k];
    }
    // Clamp numerical blowup on severe RHP poles so charts remain legible
    stepY.push(Number(Math.max(-25, Math.min(25, y)).toFixed(4)));

    if (s < steps) {
      const k1 = deriv(state);
      const k2 = deriv(state.map((v, i) => v + 0.5 * dt * k1[i]));
      const k3 = deriv(state.map((v, i) => v + 0.5 * dt * k2[i]));
      const k4 = deriv(state.map((v, i) => v + dt * k3[i]));
      state = state.map((v, i) => v + (dt / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]));
    }
  }

  const isStable = allPoles.every((p) => p.re < -1e-4);
  // Dominant pole = rightmost pole
  const domPole = [...allPoles].sort((a, b) => b.re - a.re)[0];
  const wn = domPole ? Math.hypot(domPole.re, domPole.im) : null;
  const zeta = domPole && wn && wn > 1e-6 ? -domPole.re / wn : null;

  let overshootPct: number | null = null;
  let settlingTime: number | null = null;
  if (isStable) {
    const yFinal = stepY[stepY.length - 1];
    const yMax = Math.max(...stepY);
    if (Math.abs(yFinal) > 1e-3 && yMax > yFinal) {
      overshootPct = Number((((yMax - yFinal) / Math.abs(yFinal)) * 100).toFixed(1));
    } else {
      overshootPct = 0;
    }
    const tol = Math.max(0.02, 0.02 * Math.abs(yFinal));
    let lastOut = stepT[0];
    for (let i = 0; i < stepY.length; i++) {
      if (Math.abs(stepY[i] - yFinal) > tol) lastOut = stepT[i];
    }
    settlingTime = Number(lastOut.toFixed(2));
  }

  // Bode frequency sweep
  const bodeW: number[] = [];
  const bodeMagDb: number[] = [];
  const bodePhaseDeg: number[] = [];
  let prevPhase = 0;
  for (let i = 0; i < 120; i++) {
    const w = Math.pow(10, -1 + (3 * i) / 119); // 0.1 .. 100 rad/s
    const h = evalComplexRational(allPoles, allZeros, gain, w);
    const mag = Math.max(1e-6, Math.hypot(h.re, h.im));
    let ph = (Math.atan2(h.im, h.re) * 180) / Math.PI;
    if (i > 0) {
      while (ph - prevPhase > 180) ph -= 360;
      while (ph - prevPhase < -180) ph += 360;
    }
    prevPhase = ph;
    bodeW.push(Number(w.toFixed(3)));
    bodeMagDb.push(Number((20 * Math.log10(mag)).toFixed(2)));
    bodePhaseDeg.push(Number(ph.toFixed(1)));
  }

  // Full Nyquist contour (-inf -> +inf)
  const nyquistRe: number[] = [];
  const nyquistIm: number[] = [];
  for (let i = 0; i < 90; i++) {
    const w = Math.pow(10, -1.3 + (3.2 * (89 - i)) / 89);
    const h = evalComplexRational(allPoles, allZeros, gain, -w);
    nyquistRe.push(Number(Math.max(-6, Math.min(6, h.re)).toFixed(4)));
    nyquistIm.push(Number(Math.max(-6, Math.min(6, h.im)).toFixed(4)));
  }
  for (let i = 0; i < 90; i++) {
    const w = Math.pow(10, -1.3 + (3.2 * i) / 89);
    const h = evalComplexRational(allPoles, allZeros, gain, w);
    nyquistRe.push(Number(Math.max(-6, Math.min(6, h.re)).toFixed(4)));
    nyquistIm.push(Number(Math.max(-6, Math.min(6, h.im)).toFixed(4)));
  }

  return {
    allPoles,
    allZeros,
    numCoeffs,
    denCoeffs,
    isStable,
    dominantDamping: zeta !== null ? Number(zeta.toFixed(3)) : null,
    naturalFreq: wn !== null ? Number(wn.toFixed(2)) : null,
    overshootPct,
    settlingTime,
    stepT,
    stepY,
    bodeW,
    bodeMagDb,
    bodePhaseDeg,
    nyquistRe,
    nyquistIm,
  };
}
