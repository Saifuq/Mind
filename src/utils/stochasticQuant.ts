/**
 * Ito Stochastic Differential Equations (Euler-Maruyama Ensembles + Fokker-Planck PDF)
 * and Exact Analytical Black-Scholes Option Pricing + Greeks Surface
 */

export type SdeModelKind = 'gbm' | 'ou' | 'kramers';

export interface SdeEnsembleResult {
  model: SdeModelKind;
  tGrid: number[];
  samplePaths: number[][]; // 18 plotted paths
  meanPath: number[];
  p10Path: number[];
  p90Path: number[];
  histCenters: number[];
  histDensity: number[];
  fokkerPlanckCurve: number[];
  terminalMean: number;
  terminalStd: number;
}

function createPrng(seedInit = 2026) {
  let s = seedInit >>> 0;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return Math.max(1e-12, s / 4294967296);
  };
  const randn = () => {
    const u1 = rand();
    const u2 = rand();
    return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  };
  return { randn };
}

export function simulateSdeEnsemble(
  model: SdeModelKind,
  muOrTheta: number,
  sigma: number,
  x0: number,
  tMax = 2.0,
  numTotalPaths = 420,
): SdeEnsembleResult {
  const steps = 80;
  const dt = tMax / steps;
  const sqDt = Math.sqrt(dt);
  const { randn } = createPrng(4099 + Math.round(sigma * 100));

  const tGrid = Array.from({ length: steps + 1 }, (_, i) => Number((i * dt).toFixed(3)));
  const allAtStep: number[][] = Array.from({ length: steps + 1 }, () => []);
  const samplePaths: number[][] = [];

  for (let p = 0; p < numTotalPaths; p++) {
    let x = x0;
    const traj = p < 18 ? [Number(x.toFixed(4))] : null;
    allAtStep[0].push(x);

    for (let k = 1; k <= steps; k++) {
      const dW = sqDt * randn();
      if (model === 'gbm') {
        // Exact Milstein/Euler-Maruyama geometric Brownian motion
        x = Math.max(0.02, x + muOrTheta * x * dt + sigma * x * dW);
      } else if (model === 'ou') {
        // Ornstein-Uhlenbeck reverting toward target 1.0 with rate muOrTheta
        x = x + muOrTheta * (1.0 - x) * dt + sigma * dW;
      } else {
        // Double-well Kramers bistable potential U(x) = x^4/4 - x^2/2 => drift x - x^3
        const clampX = Math.max(-2.6, Math.min(2.6, x));
        x = clampX + (clampX - clampX * clampX * clampX) * dt + sigma * dW;
      }
      allAtStep[k].push(x);
      if (traj) traj.push(Number(x.toFixed(4)));
    }
    if (traj) samplePaths.push(traj);
  }

  const meanPath: number[] = [];
  const p10Path: number[] = [];
  const p90Path: number[] = [];
  for (let k = 0; k <= steps; k++) {
    const arr = [...allAtStep[k]].sort((a, b) => a - b);
    const mean = arr.reduce((a, b) => a + b, 0) / arr.length;
    meanPath.push(Number(mean.toFixed(4)));
    p10Path.push(Number(arr[Math.floor(arr.length * 0.1)].toFixed(4)));
    p90Path.push(Number(arr[Math.floor(arr.length * 0.9)].toFixed(4)));
  }

  // Empirical histogram & theoretical Fokker-Planck stationary / exact transient PDF
  const term = allAtStep[steps];
  const terminalMean = term.reduce((a, b) => a + b, 0) / term.length;
  const terminalStd = Math.sqrt(term.reduce((a, v) => a + (v - terminalMean) ** 2, 0) / term.length);

  const lo = Math.min(...term);
  const hi = Math.max(...term);
  const span = Math.max(0.25, hi - lo);
  const bins = 24;
  const binW = span / bins;
  const counts = new Array(bins).fill(0);
  for (const v of term) {
    const b = Math.max(0, Math.min(bins - 1, Math.floor((v - lo) / binW)));
    counts[b] += 1;
  }

  const histCenters: number[] = [];
  const histDensity: number[] = [];
  const fokkerPlanckCurve: number[] = [];
  let fpSum = 0;

  for (let b = 0; b < bins; b++) {
    const xc = lo + (b + 0.5) * binW;
    histCenters.push(Number(xc.toFixed(3)));
    histDensity.push(Number((counts[b] / (numTotalPaths * binW)).toFixed(4)));

    let fp = 0;
    if (model === 'gbm' && xc > 1e-4) {
      const mLog = Math.log(Math.max(1e-4, x0)) + (muOrTheta - 0.5 * sigma * sigma) * tMax;
      const vLog = Math.max(1e-4, sigma * sigma * tMax);
      fp = Math.exp(-Math.pow(Math.log(xc) - mLog, 2) / (2 * vLog)) / (xc * Math.sqrt(2 * Math.PI * vLog));
    } else if (model === 'ou') {
      const th = Math.max(0.05, muOrTheta);
      const meanT = 1.0 + (x0 - 1.0) * Math.exp(-th * tMax);
      const varT = Math.max(1e-4, ((sigma * sigma) / (2 * th)) * (1 - Math.exp(-2 * th * tMax)));
      fp = Math.exp(-Math.pow(xc - meanT, 2) / (2 * varT)) / Math.sqrt(2 * Math.PI * varT);
    } else {
      // Gibbs-Boltzmann stationary Fokker-Planck density exp(-2 U(x) / sigma^2), U(x) = x^4/4 - x^2/2
      const diff = Math.max(0.04, 0.5 * sigma * sigma);
      const U = 0.25 * xc ** 4 - 0.5 * xc ** 2;
      fp = Math.exp(-Math.min(20, U / diff));
    }
    fpSum += fp * binW;
    fokkerPlanckCurve.push(fp);
  }

  const fpNorm = model === 'kramers' && fpSum > 1e-8 ? fpSum : 1.0;

  return {
    model,
    tGrid,
    samplePaths,
    meanPath,
    p10Path,
    p90Path,
    histCenters,
    histDensity,
    fokkerPlanckCurve: fokkerPlanckCurve.map((v) => Number((v / fpNorm).toFixed(4))),
    terminalMean: Number(terminalMean.toFixed(4)),
    terminalStd: Number(terminalStd.toFixed(4)),
  };
}

export function normCdf(x: number): number {
  const sign = x < 0 ? -1 : 1;
  const ax = Math.abs(x) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * ax);
  const erf =
    1 -
    (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t) *
      Math.exp(-ax * ax);
  return 0.5 * (1 + sign * erf);
}

export function normPdf(x: number): number {
  return Math.exp(-0.5 * x * x) / Math.sqrt(2 * Math.PI);
}

export interface OptionGreeks {
  price: number;
  delta: number;
  gamma: number;
  vega: number;    // per 1% vol shift
  thetaDay: number;
  rho: number;     // per 1% rate shift
}

export function blackScholesGreeks(
  isCall: boolean,
  spot: number,
  strike: number,
  rate: number,
  vol: number,
  maturityYrs: number,
): OptionGreeks {
  const T = Math.max(1e-4, maturityYrs);
  const v = Math.max(1e-4, vol);
  const sqT = Math.sqrt(T);
  const d1 = (Math.log(Math.max(1e-4, spot) / Math.max(1e-4, strike)) + (rate + 0.5 * v * v) * T) / (v * sqT);
  const d2 = d1 - v * sqT;

  const disc = Math.exp(-rate * T);
  const nD1 = normPdf(d1);
  const cD1 = normCdf(d1);
  const cD2 = normCdf(d2);

  const price = isCall
    ? spot * cD1 - strike * disc * cD2
    : strike * disc * normCdf(-d2) - spot * normCdf(-d1);
  const delta = isCall ? cD1 : cD1 - 1;
  const gamma = nD1 / (spot * v * sqT);
  const vega = (spot * nD1 * sqT) / 100;
  const thetaAnnual = isCall
    ? -(spot * nD1 * v) / (2 * sqT) - rate * strike * disc * cD2
    : -(spot * nD1 * v) / (2 * sqT) + rate * strike * disc * normCdf(-d2);
  const rho = isCall ? (strike * T * disc * cD2) / 100 : -(strike * T * disc * normCdf(-d2)) / 100;

  return {
    price: Number(price.toFixed(4)),
    delta: Number(delta.toFixed(4)),
    gamma: Number(gamma.toFixed(5)),
    vega: Number(vega.toFixed(4)),
    thetaDay: Number((thetaAnnual / 365).toFixed(4)),
    rho: Number(rho.toFixed(4)),
  };
}

export function buildOptionSurface(
  isCall: boolean,
  strike: number,
  rate: number,
  vol: number,
  maxT: number,
): { spots: number[]; times: number[]; pricesZ: number[][] } {
  const spots = Array.from({ length: 24 }, (_, i) => Number((strike * 0.45 + (i / 23) * strike * 1.1).toFixed(2)));
  const times = Array.from({ length: 18 }, (_, j) => Number((0.03 + (j / 17) * Math.max(0.15, maxT)).toFixed(3)));
  const pricesZ = times.map((t) => spots.map((s) => blackScholesGreeks(isCall, s, strike, rate, vol, t).price));
  return { spots, times, pricesZ };
}
