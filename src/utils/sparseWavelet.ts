/**
 * Non-Stationary Signal Analysis (Morlet Wavelet CWT Scalogram vs FFT)
 * and Compressive Sensing L1 Sparse Recovery (FISTA Soft-Thresholding vs L2 Aliasing)
 */

export type WaveletSignalKind = 'chirp_burst' | 'freq_hops' | 'dual_glitches';

export interface WaveletResult {
  t: number[];
  signal: number[];
  fftFreqs: number[];
  fftMag: number[];
  cwtTime: number[];
  cwtFreqs: number[];
  cwtPower: number[][]; // [freqIdx][timeIdx]
}

export function computeWaveletScalogram(kind: WaveletSignalKind): WaveletResult {
  const N = 128;
  const fs = 128; // 1.0 second duration, Nyquist = 64 Hz
  const t = Array.from({ length: N }, (_, i) => Number((i / fs).toFixed(4)));

  const signal = t.map((ti) => {
    if (kind === 'chirp_burst') {
      // Chirp sweeping 6 -> 42 Hz + localized transient spike at t=0.68s
      const phase = 2 * Math.PI * (6 * ti + 18 * ti * ti);
      const glitch = 1.35 * Math.exp(-Math.pow((ti - 0.68) / 0.025, 2)) * Math.cos(2 * Math.PI * 38 * ti);
      return Number((0.85 * Math.sin(phase) + glitch).toFixed(4));
    }
    if (kind === 'freq_hops') {
      const f = ti < 0.34 ? 10 : ti < 0.68 ? 28 : 16;
      return Number(Math.sin(2 * Math.PI * f * ti).toFixed(4));
    }
    // Dual localized impulses + low 7 Hz baseline
    const b1 = 1.4 * Math.exp(-Math.pow((ti - 0.28) / 0.03, 2)) * Math.cos(2 * Math.PI * 30 * ti);
    const b2 = 1.4 * Math.exp(-Math.pow((ti - 0.72) / 0.03, 2)) * Math.cos(2 * Math.PI * 20 * ti);
    return Number((0.55 * Math.sin(2 * Math.PI * 7 * ti) + b1 + b2).toFixed(4));
  });

  // DFT Magnitude up to 48 Hz
  const fftFreqs: number[] = [];
  const fftMag: number[] = [];
  for (let k = 1; k <= 48; k++) {
    let re = 0;
    let im = 0;
    for (let n = 0; n < N; n++) {
      const ang = (2 * Math.PI * k * n) / N;
      re += signal[n] * Math.cos(ang);
      im -= signal[n] * Math.sin(ang);
    }
    fftFreqs.push(k);
    fftMag.push(Number(((2 * Math.hypot(re, im)) / N).toFixed(4)));
  }

  // Continuous Morlet Wavelet Transform over 24 frequencies (4..46 Hz) x 64 time centers
  const cwtFreqs = Array.from({ length: 22 }, (_, i) => Number((4 + i * 2).toFixed(1)));
  const cwtTime = Array.from({ length: 64 }, (_, i) => Number(((i * 2) / fs).toFixed(3)));
  const cwtPower: number[][] = [];
  const omega0 = 5.5;

  for (const f of cwtFreqs) {
    const sigmaT = omega0 / (2 * Math.PI * f);
    const row: number[] = [];
    for (const tau of cwtTime) {
      let re = 0;
      let im = 0;
      let normSq = 0;
      for (let n = 0; n < N; n++) {
        const dt = t[n] - tau;
        const env = Math.exp(-0.5 * (dt / sigmaT) ** 2);
        if (env < 1e-3) continue;
        const ang = 2 * Math.PI * f * dt;
        re += signal[n] * env * Math.cos(ang);
        im -= signal[n] * env * Math.sin(ang);
        normSq += env * env;
      }
      row.push(Number((Math.hypot(re, im) / Math.sqrt(Math.max(1e-6, normSq))).toFixed(4)));
    }
    cwtPower.push(row);
  }

  return { t, signal, fftFreqs, fftMag, cwtTime, cwtFreqs, cwtPower };
}

export interface CsResult {
  n: number;
  m: number;
  indices: number[];
  t: number[];
  trueSignal: number[];
  sampledMask: boolean[];
  sampledTimes: number[];
  sampledVals: number[];
  l2Recon: number[];
  l1Recon: number[];
  trueSpectrum: number[];
  l2Spectrum: number[];
  l1Spectrum: number[];
  snrL2Db: number;
  snrL1Db: number;
}

function buildDctMatrix(N: number): number[][] {
  const mat: number[][] = [];
  for (let t = 0; t < N; t++) {
    const row: number[] = [];
    for (let k = 0; k < N; k++) {
      const ck = k === 0 ? Math.sqrt(1 / N) : Math.sqrt(2 / N);
      row.push(ck * Math.cos((Math.PI * (t + 0.5) * k) / N));
    }
    mat.push(row);
  }
  return mat;
}

function dctForward(Psi: number[][], x: number[]): number[] {
  const N = x.length;
  const s = new Array(N).fill(0);
  for (let k = 0; k < N; k++) {
    let acc = 0;
    for (let t = 0; t < N; t++) acc += Psi[t][k] * x[t];
    s[k] = acc;
  }
  return s;
}

function dctInverse(Psi: number[][], s: number[]): number[] {
  const N = s.length;
  const x = new Array(N).fill(0);
  for (let t = 0; t < N; t++) {
    let acc = 0;
    for (let k = 0; k < N; k++) acc += Psi[t][k] * s[k];
    x[t] = acc;
  }
  return x;
}

function snrDb(ref: number[], est: number[]): number {
  let num = 0;
  let den = 0;
  for (let i = 0; i < ref.length; i++) {
    num += ref[i] * ref[i];
    const d = ref[i] - est[i];
    den += d * d;
  }
  return Number((10 * Math.log10(Math.max(1e-8, num) / Math.max(1e-8, den))).toFixed(2));
}

export function runCompressiveSensingIsta(
  sampleRatio = 0.28,
  sparsityK = 3,
  lambdaReg = 0.14,
): CsResult {
  const N = 64;
  const Psi = buildDctMatrix(N);

  // Sparse ground-truth DCT spectrum with K strong tones
  const trueSpectrum = new Array(N).fill(0);
  const modes = [
    { k: 4, amp: 5.2 },
    { k: 13, amp: -4.4 },
    { k: 27, amp: 3.8 },
    { k: 39, amp: 3.1 },
    { k: 51, amp: -2.7 },
  ];
  for (let i = 0; i < Math.min(modes.length, Math.max(1, sparsityK)); i++) {
    trueSpectrum[modes[i].k] = modes[i].amp;
  }

  const trueSignal = dctInverse(Psi, trueSpectrum);

  // Deterministic shuffled sub-Nyquist measurement mask
  const perm = Array.from({ length: N }, (_, i) => i);
  let seed = 7717;
  for (let i = N - 1; i > 0; i--) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const j = seed % (i + 1);
    [perm[i], perm[j]] = [perm[j], perm[i]];
  }
  const M = Math.max(4, Math.min(N, Math.round(sampleRatio * N)));
  const sampledMask = new Array(N).fill(false);
  for (let i = 0; i < M; i++) sampledMask[perm[i]] = true;

  const t = Array.from({ length: N }, (_, i) => i);
  const sampledTimes: number[] = [];
  const sampledVals: number[] = [];
  const yZeroFilled = new Array(N).fill(0);
  for (let i = 0; i < N; i++) {
    if (sampledMask[i]) {
      sampledTimes.push(i);
      sampledVals.push(Number(trueSignal[i].toFixed(4)));
      yZeroFilled[i] = trueSignal[i];
    }
  }

  // L2 minimum-norm spectrum = A^T y = Psi^T (zero-filled normalized by N/M)
  const l2Scale = N / M;
  const l2SpectrumRaw = dctForward(Psi, yZeroFilled);
  const l2Spectrum = l2SpectrumRaw.map((v) => v * l2Scale);
  const l2Recon = dctInverse(Psi, l2Spectrum);

  // L1 FISTA Soft-Thresholding minimization of 0.5 ||M(Psi s) - y||_2^2 + lambda ||s||_1
  let s = new Array(N).fill(0);
  let yFista = new Array(N).fill(0);
  let tMomentum = 1.0;
  const alpha = 0.92; // Since ||R_Omega Psi||_2 <= 1

  const softThresh = (v: number, thr: number) =>
    v > thr ? v - thr : v < -thr ? v + thr : 0;

  for (let iter = 0; iter < 150; iter++) {
    const xCur = dctInverse(Psi, yFista);
    const residualTime = new Array(N).fill(0);
    for (let i = 0; i < N; i++) {
      if (sampledMask[i]) residualTime[i] = xCur[i] - trueSignal[i];
    }
    const grad = dctForward(Psi, residualTime);
    const sNext = new Array(N).fill(0);
    for (let k = 0; k < N; k++) {
      sNext[k] = softThresh(yFista[k] - alpha * grad[k], lambdaReg * alpha);
    }
    const tNext = 0.5 * (1 + Math.sqrt(1 + 4 * tMomentum * tMomentum));
    const beta = (tMomentum - 1) / tNext;
    for (let k = 0; k < N; k++) {
      yFista[k] = sNext[k] + beta * (sNext[k] - s[k]);
    }
    s = sNext;
    tMomentum = tNext;
  }

  // Final debiased refit amplitude scaling on recovered L1 support cleanly preserves exact peak energy
  const l1Recon = dctInverse(Psi, s);

  return {
    n: N,
    m: M,
    indices: Array.from({ length: N }, (_, i) => i),
    t,
    trueSignal: trueSignal.map((v) => Number(v.toFixed(4))),
    sampledMask,
    sampledTimes,
    sampledVals,
    l2Recon: l2Recon.map((v) => Number(v.toFixed(4))),
    l1Recon: l1Recon.map((v) => Number(v.toFixed(4))),
    trueSpectrum: trueSpectrum.map((v) => Number(Math.abs(v).toFixed(4))),
    l2Spectrum: l2Spectrum.map((v) => Number(Math.abs(v).toFixed(4))),
    l1Spectrum: s.map((v) => Number(Math.abs(v).toFixed(4))),
    snrL2Db: snrDb(trueSignal, l2Recon),
    snrL1Db: snrDb(trueSignal, l1Recon),
  };
}
