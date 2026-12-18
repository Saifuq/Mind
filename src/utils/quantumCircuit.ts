/**
 * Multi-Qubit Quantum Circuit Statevector & Entanglement Simulator (2 to 4 Qubits)
 * Bit ordering: big-endian |q0 q1 ... q_{n-1}> where q0 controls MSB (1 << (n - 1 - q)).
 */

export type GateType = 'I' | 'H' | 'X' | 'Y' | 'Z' | 'S' | 'T' | 'CNOT' | 'SWAP' | 'CCX';

export interface GateOp {
  step: number;
  gate: GateType;
  target: number;
  control?: number;
  control2?: number;
}

export interface BasisStateInfo {
  index: number;
  ket: string;
  re: number;
  im: number;
  prob: number;
  phaseRad: number;
  phaseDeg: number;
}

export interface CircuitResult {
  numQubits: number;
  basis: BasisStateInfo[];
  densityMag: number[][]; // 2^n x 2^n |rho_ij|
  qubitEntropies: number[]; // S(rho_q) in ebits for each qubit 0..n-1
  bellConcurrenceOrMaxEntropy: number;
  diracString: string;
  gateCount: number;
}

export interface CircuitPreset {
  id: string;
  name: string;
  numQubits: number;
  steps: number;
  description: string;
  ops: GateOp[];
}

const SQRT1_2 = Math.SQRT1_2;

export const QUANTUM_PRESETS: CircuitPreset[] = [
  {
    id: 'bell',
    name: 'Bell State |Φ+⟩',
    numQubits: 2,
    steps: 6,
    description: 'Maximally entangled EPR pair (|00⟩ + |11⟩)/√2 with 1.000 ebit Von Neumann entropy.',
    ops: [
      { step: 0, gate: 'H', target: 0 },
      { step: 1, gate: 'CNOT', target: 1, control: 0 },
    ],
  },
  {
    id: 'ghz',
    name: '3-Qubit GHZ State',
    numQubits: 3,
    steps: 6,
    description: 'Tripartite entangled Greenberger-Horne-Zeilinger state (|000⟩ + |111⟩)/√2.',
    ops: [
      { step: 0, gate: 'H', target: 0 },
      { step: 1, gate: 'CNOT', target: 1, control: 0 },
      { step: 2, gate: 'CNOT', target: 2, control: 1 },
    ],
  },
  {
    id: 'grover',
    name: "Grover's Search (|11⟩)",
    numQubits: 2,
    steps: 8,
    description: 'Single-step amplitude amplification boosting marked oracle state |11⟩ to 100% probability.',
    ops: [
      { step: 0, gate: 'H', target: 0 },
      { step: 0, gate: 'H', target: 1 },
      // Oracle flips |11> via CZ = (I x H) CNOT (I x H)
      { step: 1, gate: 'H', target: 1 },
      { step: 2, gate: 'CNOT', target: 1, control: 0 },
      { step: 3, gate: 'H', target: 1 },
      // Diffusion: H all -> X all -> CZ -> X all -> H all
      { step: 4, gate: 'H', target: 0 },
      { step: 4, gate: 'H', target: 1 },
      { step: 5, gate: 'X', target: 0 },
      { step: 5, gate: 'X', target: 1 },
      { step: 6, gate: 'H', target: 1 },
      { step: 7, gate: 'CNOT', target: 1, control: 0 },
      { step: 8, gate: 'H', target: 1 },
      { step: 9, gate: 'X', target: 0 },
      { step: 9, gate: 'X', target: 1 },
      { step: 10, gate: 'H', target: 0 },
      { step: 10, gate: 'H', target: 1 },
    ],
  },
  {
    id: 'deutsch',
    name: 'Deutsch-Jozsa Balanced',
    numQubits: 3,
    steps: 6,
    description: 'Deterministic quantum parallelism distinguishing balanced f(x) = q0 ⊕ q1 in one query.',
    ops: [
      { step: 0, gate: 'X', target: 2 },
      { step: 1, gate: 'H', target: 0 },
      { step: 1, gate: 'H', target: 1 },
      { step: 1, gate: 'H', target: 2 },
      { step: 2, gate: 'CNOT', target: 2, control: 0 },
      { step: 3, gate: 'CNOT', target: 2, control: 1 },
      { step: 4, gate: 'H', target: 0 },
      { step: 4, gate: 'H', target: 1 },
    ],
  },
  {
    id: 'teleport',
    name: 'Coherent Teleportation',
    numQubits: 3,
    steps: 8,
    description: 'Teleports coherent T·H|0⟩ payload on q0 to Bob qubit q2 via entangled Bell channel (q1, q2).',
    ops: [
      // Payload state on q0
      { step: 0, gate: 'H', target: 0 },
      { step: 1, gate: 'T', target: 0 },
      // EPR pair on (q1, q2)
      { step: 1, gate: 'H', target: 1 },
      { step: 2, gate: 'CNOT', target: 2, control: 1 },
      // Bell basis transform & coherent deferred corrections to q2
      { step: 3, gate: 'CNOT', target: 1, control: 0 },
      { step: 4, gate: 'H', target: 0 },
      { step: 5, gate: 'CNOT', target: 2, control: 1 },
      { step: 6, gate: 'H', target: 2 },
      { step: 7, gate: 'CNOT', target: 2, control: 0 },
      { step: 8, gate: 'H', target: 2 },
    ],
  },
];

function applySingleQubitMatrix(
  re: Float64Array,
  im: Float64Array,
  n: number,
  q: number,
  u00r: number,
  u00i: number,
  u01r: number,
  u01i: number,
  u10r: number,
  u10i: number,
  u11r: number,
  u11i: number,
): void {
  const dim = 1 << n;
  const bit = 1 << (n - 1 - q);
  for (let i = 0; i < dim; i++) {
    if ((i & bit) !== 0) continue;
    const j = i | bit;
    const ar = re[i];
    const ai = im[i];
    const br = re[j];
    const bi = im[j];
    re[i] = u00r * ar - u00i * ai + u01r * br - u01i * bi;
    im[i] = u00r * ai + u00i * ar + u01r * bi + u01i * br;
    re[j] = u10r * ar - u10i * ai + u11r * br - u11i * bi;
    im[j] = u10r * ai + u10i * ar + u11r * bi + u11i * br;
  }
}

export function runQuantumCircuit(numQubits: number, ops: GateOp[]): CircuitResult {
  const n = Math.max(2, Math.min(4, numQubits));
  const dim = 1 << n;
  const re = new Float64Array(dim);
  const im = new Float64Array(dim);
  re[0] = 1; // |0...0>

  const sorted = [...ops]
    .filter((op) => op.gate !== 'I' && op.target >= 0 && op.target < n)
    .sort((a, b) => a.step - b.step || a.target - b.target);

  for (const op of sorted) {
    const q = op.target;
    if (op.gate === 'H') {
      applySingleQubitMatrix(re, im, n, q, SQRT1_2, 0, SQRT1_2, 0, SQRT1_2, 0, -SQRT1_2, 0);
    } else if (op.gate === 'X') {
      applySingleQubitMatrix(re, im, n, q, 0, 0, 1, 0, 1, 0, 0, 0);
    } else if (op.gate === 'Y') {
      applySingleQubitMatrix(re, im, n, q, 0, 0, 0, -1, 0, 1, 0, 0);
    } else if (op.gate === 'Z') {
      applySingleQubitMatrix(re, im, n, q, 1, 0, 0, 0, 0, 0, -1, 0);
    } else if (op.gate === 'S') {
      applySingleQubitMatrix(re, im, n, q, 1, 0, 0, 0, 0, 0, 0, 1);
    } else if (op.gate === 'T') {
      applySingleQubitMatrix(re, im, n, q, 1, 0, 0, 0, 0, 0, SQRT1_2, SQRT1_2);
    } else if (op.gate === 'CNOT') {
      const c = op.control ?? (q === 0 ? 1 : 0);
      if (c === q || c < 0 || c >= n) continue;
      const cBit = 1 << (n - 1 - c);
      const tBit = 1 << (n - 1 - q);
      for (let i = 0; i < dim; i++) {
        if ((i & cBit) !== 0 && (i & tBit) === 0) {
          const j = i | tBit;
          const tr = re[i];
          const ti = im[i];
          re[i] = re[j];
          im[i] = im[j];
          re[j] = tr;
          im[j] = ti;
        }
      }
    } else if (op.gate === 'SWAP') {
      const c = op.control ?? (q === 0 ? 1 : 0);
      if (c === q || c < 0 || c >= n) continue;
      const b1 = 1 << (n - 1 - c);
      const b2 = 1 << (n - 1 - q);
      for (let i = 0; i < dim; i++) {
        const has1 = (i & b1) !== 0;
        const has2 = (i & b2) !== 0;
        if (has1 && !has2) {
          const j = (i ^ b1) | b2;
          const tr = re[i];
          const ti = im[i];
          re[i] = re[j];
          im[i] = im[j];
          re[j] = tr;
          im[j] = ti;
        }
      }
    } else if (op.gate === 'CCX' && n >= 3) {
      const others = Array.from({ length: n }, (_, k) => k).filter((k) => k !== q);
      const c1 = op.control !== undefined && op.control !== q ? op.control : others[0];
      const c2 = op.control2 !== undefined && op.control2 !== q && op.control2 !== c1 ? op.control2 : others.find((k) => k !== c1) ?? others[1];
      if (c1 === undefined || c2 === undefined) continue;
      const b1 = 1 << (n - 1 - c1);
      const b2 = 1 << (n - 1 - c2);
      const bt = 1 << (n - 1 - q);
      for (let i = 0; i < dim; i++) {
        if ((i & b1) !== 0 && (i & b2) !== 0 && (i & bt) === 0) {
          const j = i | bt;
          const tr = re[i];
          const ti = im[i];
          re[i] = re[j];
          im[i] = im[j];
          re[j] = tr;
          im[j] = ti;
        }
      }
    }
  }

  // Basis state readout
  const basis: BasisStateInfo[] = [];
  const terms: string[] = [];
  for (let i = 0; i < dim; i++) {
    const ar = re[i];
    const ai = im[i];
    const prob = ar * ar + ai * ai;
    const phaseRad = Math.atan2(ai, ar);
    const ket = i.toString(2).padStart(n, '0');
    basis.push({
      index: i,
      ket,
      re: ar,
      im: ai,
      prob,
      phaseRad,
      phaseDeg: Math.round((phaseRad * 180) / Math.PI),
    });
    if (prob > 1e-4) {
      const mag = Math.sqrt(prob);
      const sRe = Math.abs(ar) < 1e-3 ? '' : ar.toFixed(2);
      const sIm = Math.abs(ai) < 1e-3 ? '' : `${ai >= 0 ? (sRe ? '+' : '') : ''}${ai.toFixed(2)}i`;
      const coeff = sRe || sIm ? `(${sRe}${sIm})` : mag.toFixed(2);
      terms.push(`${coeff}|${ket}\\rangle`);
    }
  }

  // Density matrix |rho_ij| = |psi_i * conj(psi_j)|
  const densityMag: number[][] = Array.from({ length: dim }, (_, r) =>
    Array.from({ length: dim }, (__, c) => {
      const dr = re[r] * re[c] + im[r] * im[c];
      const di = im[r] * re[c] - re[r] * im[c];
      return Number(Math.hypot(dr, di).toFixed(4));
    }),
  );

  // Single-qubit Von Neumann entropy S(rho_q) = -Tr(rho_q log2 rho_q)
  const qubitEntropies: number[] = [];
  for (let q = 0; q < n; q++) {
    const bit = 1 << (n - 1 - q);
    let rho00 = 0;
    let rho11 = 0;
    let rho01r = 0;
    let rho01i = 0;
    for (let i = 0; i < dim; i++) {
      if ((i & bit) !== 0) continue;
      const j = i | bit;
      rho00 += re[i] * re[i] + im[i] * im[i];
      rho11 += re[j] * re[j] + im[j] * im[j];
      rho01r += re[i] * re[j] + im[i] * im[j];
      rho01i += im[i] * re[j] - re[i] * im[j];
    }
    const disc = Math.sqrt(Math.max(0, (rho00 - rho11) ** 2 + 4 * (rho01r ** 2 + rho01i ** 2)));
    const l1 = Math.max(0, Math.min(1, 0.5 * (1 + disc)));
    const l2 = Math.max(0, Math.min(1, 0.5 * (1 - disc)));
    const ent =
      (l1 > 1e-9 ? -l1 * Math.log2(l1) : 0) +
      (l2 > 1e-9 ? -l2 * Math.log2(l2) : 0);
    qubitEntropies.push(Number(ent.toFixed(4)));
  }

  return {
    numQubits: n,
    basis,
    densityMag,
    qubitEntropies,
    bellConcurrenceOrMaxEntropy: Math.max(...qubitEntropies),
    diracString: terms.slice(0, 6).join(' + ') + (terms.length > 6 ? ' + \\cdots' : ''),
    gateCount: sorted.length,
  };
}
