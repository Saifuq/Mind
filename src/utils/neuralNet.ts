/**
 * Real-Time Multi-Layer Perceptron (MLP) + Backpropagation Engine
 * Supports non-linear 2D classification manifolds (Spiral, XOR, Rings, Crescents)
 */

export type ActivationKind = 'tanh' | 'relu' | 'sigmoid';
export type DatasetKind = 'spiral' | 'xor' | 'circle' | 'moon';

export interface SamplePoint {
  x: number; // normalized roughly [-1, 1]
  y: number;
  label: 0 | 1;
}

export interface NetworkTelemetry {
  epoch: number;
  loss: number;
  accuracy: number;
  layerGradNorms: number[];
}

export function generateDataset(kind: DatasetKind, count = 160): SamplePoint[] {
  let seed = 4242;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const randn = () => (rand() + rand() + rand() - 1.5) * 0.45;
  const pts: SamplePoint[] = [];
  const half = Math.floor(count / 2);

  if (kind === 'spiral') {
    for (let c = 0; c < 2; c++) {
      for (let i = 0; i < half; i++) {
        const r = (i / half) * 0.92;
        const theta = (i / half) * 2.8 * Math.PI + c * Math.PI + (rand() - 0.5) * 0.24;
        pts.push({ x: r * Math.cos(theta), y: r * Math.sin(theta), label: c as 0 | 1 });
      }
    }
  } else if (kind === 'xor') {
    for (let i = 0; i < count; i++) {
      const qx = rand() > 0.5 ? 1 : -1;
      const qy = rand() > 0.5 ? 1 : -1;
      const x = qx * (0.25 + rand() * 0.65);
      const y = qy * (0.25 + rand() * 0.65);
      const label: 0 | 1 = x * y >= 0 ? 1 : 0;
      pts.push({ x, y, label });
    }
  } else if (kind === 'circle') {
    for (let i = 0; i < half; i++) {
      const r = rand() * 0.4;
      const a = rand() * Math.PI * 2;
      pts.push({ x: r * Math.cos(a), y: r * Math.sin(a), label: 1 });
    }
    for (let i = 0; i < half; i++) {
      const r = 0.62 + rand() * 0.3;
      const a = rand() * Math.PI * 2;
      pts.push({ x: r * Math.cos(a), y: r * Math.sin(a), label: 0 });
    }
  } else {
    // Two interleaving moons
    for (let i = 0; i < half; i++) {
      const t = (i / half) * Math.PI;
      pts.push({ x: Math.cos(t) * 0.65 - 0.22 + randn() * 0.14, y: Math.sin(t) * 0.65 - 0.1 + randn() * 0.14, label: 0 });
    }
    for (let i = 0; i < half; i++) {
      const t = (i / half) * Math.PI;
      pts.push({ x: -Math.cos(t) * 0.65 + 0.22 + randn() * 0.14, y: -Math.sin(t) * 0.65 + 0.22 + randn() * 0.14, label: 1 });
    }
  }
  return pts;
}

function activate(z: number, kind: ActivationKind): number {
  if (kind === 'tanh') return Math.tanh(z);
  if (kind === 'relu') return z > 0 ? z : 0.02 * z; // Leaky ReLU avoids dead units
  return 1 / (1 + Math.exp(-Math.max(-18, Math.min(18, z))));
}

function activateDeriv(a: number, z: number, kind: ActivationKind): number {
  if (kind === 'tanh') return 1 - a * a;
  if (kind === 'relu') return z > 0 ? 1 : 0.02;
  return a * (1 - a);
}

export class MlpNetwork {
  readonly layerSizes: number[];
  readonly activation: ActivationKind;
  weights: number[][][]; // [layer][toNeuron][fromNeuron]
  biases: number[][];
  lastGrads: number[][][];
  epoch = 0;

  // Adam state for fast, reliable browser convergence
  private mW: number[][][];
  private vW: number[][][];
  private mB: number[][];
  private vB: number[][];

  constructor(hiddenSizes: number[], activation: ActivationKind = 'tanh') {
    this.layerSizes = [2, ...hiddenSizes, 1];
    this.activation = activation;
    this.weights = [];
    this.biases = [];
    this.lastGrads = [];
    this.mW = [];
    this.vW = [];
    this.mB = [];
    this.vB = [];

    let seed = 9001;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296 - 0.5;
    };

    for (let l = 1; l < this.layerSizes.length; l++) {
      const fanIn = this.layerSizes[l - 1];
      const fanOut = this.layerSizes[l];
      const scale = Math.sqrt(2 / fanIn);
      const wMat: number[][] = [];
      const gMat: number[][] = [];
      const mwMat: number[][] = [];
      const vwMat: number[][] = [];
      for (let i = 0; i < fanOut; i++) {
        const row: number[] = [];
        const gRow: number[] = [];
        for (let j = 0; j < fanIn; j++) {
          row.push(rand() * 2 * scale);
          gRow.push(0);
        }
        wMat.push(row);
        gMat.push(gRow);
        mwMat.push(new Array(fanIn).fill(0));
        vwMat.push(new Array(fanIn).fill(0));
      }
      this.weights.push(wMat);
      this.lastGrads.push(gMat);
      this.mW.push(mwMat);
      this.vW.push(vwMat);
      this.biases.push(new Array(fanOut).fill(0));
      this.mB.push(new Array(fanOut).fill(0));
      this.vB.push(new Array(fanOut).fill(0));
    }
  }

  predict(x: number, y: number): { prob: number; acts: number[][]; preActs: number[][] } {
    const acts: number[][] = [[x, y]];
    const preActs: number[][] = [];
    let cur = [x, y];
    const numLayers = this.weights.length;

    for (let l = 0; l < numLayers; l++) {
      const wMat = this.weights[l];
      const bVec = this.biases[l];
      const nextZ: number[] = [];
      const nextA: number[] = [];
      const isOutput = l === numLayers - 1;
      for (let i = 0; i < wMat.length; i++) {
        let z = bVec[i];
        const row = wMat[i];
        for (let j = 0; j < row.length; j++) z += row[j] * cur[j];
        nextZ.push(z);
        nextA.push(isOutput ? activate(z, 'sigmoid') : activate(z, this.activation));
      }
      preActs.push(nextZ);
      acts.push(nextA);
      cur = nextA;
    }
    return { prob: cur[0], acts, preActs };
  }

  trainStep(samples: SamplePoint[], lr = 0.045, l2Reg = 0.0005): NetworkTelemetry {
    const numLayers = this.weights.length;
    const gW = this.weights.map((m) => m.map((r) => new Array(r.length).fill(0)));
    const gB = this.biases.map((v) => new Array(v.length).fill(0));

    let totalLoss = 0;
    let correct = 0;

    for (const pt of samples) {
      const { prob, acts, preActs } = this.predict(pt.x, pt.y);
      const pClip = Math.max(1e-7, Math.min(1 - 1e-7, prob));
      totalLoss += -(pt.label * Math.log(pClip) + (1 - pt.label) * Math.log(1 - pClip));
      if ((prob >= 0.5 ? 1 : 0) === pt.label) correct += 1;

      // Output gradient for BCE + Sigmoid: dL/dz_out = prob - y
      let delta: number[] = [prob - pt.label];

      for (let l = numLayers - 1; l >= 0; l--) {
        const aPrev = acts[l];
        for (let i = 0; i < delta.length; i++) {
          gB[l][i] += delta[i];
          for (let j = 0; j < aPrev.length; j++) {
            gW[l][i][j] += delta[i] * aPrev[j];
          }
        }
        if (l > 0) {
          const prevDelta = new Array(aPrev.length).fill(0);
          for (let j = 0; j < aPrev.length; j++) {
            let errSum = 0;
            for (let i = 0; i < delta.length; i++) {
              errSum += this.weights[l][i][j] * delta[i];
            }
            prevDelta[j] = errSum * activateDeriv(acts[l][j], preActs[l - 1][j], this.activation);
          }
          delta = prevDelta;
        }
      }
    }

    this.epoch += 1;
    const invN = 1 / Math.max(1, samples.length);
    const beta1 = 0.9;
    const beta2 = 0.999;
    const b1c = 1 - Math.pow(beta1, this.epoch);
    const b2c = 1 - Math.pow(beta2, this.epoch);
    const layerGradNorms: number[] = [];

    for (let l = 0; l < numLayers; l++) {
      let sqSum = 0;
      for (let i = 0; i < this.weights[l].length; i++) {
        const gb = gB[l][i] * invN;
        this.mB[l][i] = beta1 * this.mB[l][i] + (1 - beta1) * gb;
        this.vB[l][i] = beta2 * this.vB[l][i] + (1 - beta2) * gb * gb;
        this.biases[l][i] -= (lr * (this.mB[l][i] / b1c)) / (Math.sqrt(this.vB[l][i] / b2c) + 1e-8);

        for (let j = 0; j < this.weights[l][i].length; j++) {
          const gw = gW[l][i][j] * invN + l2Reg * this.weights[l][i][j];
          this.lastGrads[l][i][j] = gw;
          sqSum += gw * gw;
          this.mW[l][i][j] = beta1 * this.mW[l][i][j] + (1 - beta1) * gw;
          this.vW[l][i][j] = beta2 * this.vW[l][i][j] + (1 - beta2) * gw * gw;
          this.weights[l][i][j] -=
            (lr * (this.mW[l][i][j] / b1c)) / (Math.sqrt(this.vW[l][i][j] / b2c) + 1e-8);
        }
      }
      layerGradNorms.push(Number(Math.sqrt(sqSum).toFixed(4)));
    }

    return {
      epoch: this.epoch,
      loss: Number((totalLoss * invN).toFixed(4)),
      accuracy: Number(((correct * 100) * invN).toFixed(1)),
      layerGradNorms,
    };
  }
}
