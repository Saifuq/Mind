/**
 * Open-System Quantum Decoherence (Kraus Channels) & Quantum Error Correction (3-Qubit & d=3 Surface Code)
 */

export type InitialQubitState = 'plus' | 'zero' | 'one' | 'plusI' | 'custom';

export interface KrausNoiseParams {
  initialState: InitialQubitState;
  customThetaDeg: number;
  customPhiDeg: number;
  pBitFlip: number;    // 0 .. 0.5
  pPhaseFlip: number;  // 0 .. 0.5
  gammaT1: number;     // amplitude damping gamma = 1 - exp(-t/T1), 0 .. 0.99
  pDepolarize: number; // 0 .. 0.75
}

export interface DecoherenceResult {
  rho00: number;
  rho11: number;
  rho01r: number;
  rho01i: number;
  rx: number;
  ry: number;
  rz: number;
  blochRadius: number;
  purity: number;
  entropyBits: number;
  fidelity: number;
  tGrid: number[];
  purityCurve: number[];
  coherenceCurve: number[];
}

export type PauliErr = 'I' | 'X' | 'Z' | 'Y';
export type QecCodeType = 'bitflip3' | 'phaseflip3' | 'surface9';

export interface SyndromeCheck {
  id: string;
  label: string;
  basis: 'X' | 'Z';
  qubits: number[];
  triggered: boolean;
}

export interface QecLatticeState {
  codeType: QecCodeType;
  dataErrors: PauliErr[];
  syndromes: SyndromeCheck[];
  suggestedFixes: { qubit: number; fix: PauliErr }[];
  logicalStatus: 'clean' | 'correctable' | 'corrected' | 'logical_fault';
  summary: string;
}

type CMat = [number, number, number, number, number, number, number, number]; // [a00r,a00i, a01r,a01i, a10r,a10i, a11r,a11i]

function matMul(A: CMat, B: CMat): CMat {
  const mul = (ar: number, ai: number, br: number, bi: number): [number, number] => [
    ar * br - ai * bi,
    ar * bi + ai * br,
  ];
  const out: CMat = [0, 0, 0, 0, 0, 0, 0, 0];
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 2; c++) {
      let sr = 0;
      let si = 0;
      for (let k = 0; k < 2; k++) {
        const [pr, pi] = mul(A[(r * 2 + k) * 2], A[(r * 2 + k) * 2 + 1], B[(k * 2 + c) * 2], B[(k * 2 + c) * 2 + 1]);
        sr += pr;
        si += pi;
      }
      out[(r * 2 + c) * 2] = sr;
      out[(r * 2 + c) * 2 + 1] = si;
    }
  }
  return out;
}

function conjTrans(M: CMat): CMat {
  return [M[0], -M[1], M[4], -M[5], M[2], -M[3], M[6], -M[7]];
}

function applyKrausChannel(rho: CMat, ops: CMat[]): CMat {
  const acc: CMat = [0, 0, 0, 0, 0, 0, 0, 0];
  for (const E of ops) {
    const term = matMul(E, matMul(rho, conjTrans(E)));
    for (let i = 0; i < 8; i++) acc[i] += term[i];
  }
  return acc;
}

function initPureDensity(params: KrausNoiseParams): { rho0: CMat; alphaR: number; alphaI: number; betaR: number; betaI: number } {
  let th = Math.PI * 0.5;
  let ph = 0;
  if (params.initialState === 'zero') {
    th = 0;
    ph = 0;
  } else if (params.initialState === 'one') {
    th = Math.PI;
    ph = 0;
  } else if (params.initialState === 'plus') {
    th = Math.PI * 0.5;
    ph = 0;
  } else if (params.initialState === 'plusI') {
    th = Math.PI * 0.5;
    ph = Math.PI * 0.5;
  } else {
    th = (params.customThetaDeg * Math.PI) / 180;
    ph = (params.customPhiDeg * Math.PI) / 180;
  }
  const aR = Math.cos(th * 0.5);
  const aI = 0;
  const s = Math.sin(th * 0.5);
  const bR = s * Math.cos(ph);
  const bI = s * Math.sin(ph);

  // |psi><psi|
  const rho0: CMat = [
    aR * aR,
    0,
    aR * bR,
    -aR * bI,
    bR * aR,
    bI * aR,
    bR * bR + bI * bI,
    0,
  ];
  return { rho0, alphaR: aR, alphaI: aI, betaR: bR, betaI: bI };
}

function evolveRhoWithScaling(rhoInit: CMat, params: KrausNoiseParams, scale: number): CMat {
  let rho: CMat = [...rhoInit] as CMat;

  const px = Math.max(0, Math.min(0.5, params.pBitFlip * scale));
  if (px > 1e-6) {
    const s0 = Math.sqrt(1 - px);
    const s1 = Math.sqrt(px);
    rho = applyKrausChannel(rho, [
      [s0, 0, 0, 0, 0, 0, s0, 0],
      [0, 0, s1, 0, s1, 0, 0, 0],
    ]);
  }

  const pz = Math.max(0, Math.min(0.5, params.pPhaseFlip * scale));
  if (pz > 1e-6) {
    const s0 = Math.sqrt(1 - pz);
    const s1 = Math.sqrt(pz);
    rho = applyKrausChannel(rho, [
      [s0, 0, 0, 0, 0, 0, s0, 0],
      [s1, 0, 0, 0, 0, 0, -s1, 0],
    ]);
  }

  const g1 = Math.max(0, Math.min(0.99, 1 - Math.pow(1 - params.gammaT1, scale)));
  if (g1 > 1e-6) {
    const sq1 = Math.sqrt(1 - g1);
    const sqG = Math.sqrt(g1);
    rho = applyKrausChannel(rho, [
      [1, 0, 0, 0, 0, 0, sq1, 0],
      [0, 0, sqG, 0, 0, 0, 0, 0],
    ]);
  }

  const pd = Math.max(0, Math.min(0.75, params.pDepolarize * scale));
  if (pd > 1e-6) {
    const s0 = Math.sqrt(1 - pd);
    const sp = Math.sqrt(pd / 3);
    rho = applyKrausChannel(rho, [
      [s0, 0, 0, 0, 0, 0, s0, 0],
      [0, 0, sp, 0, sp, 0, 0, 0],
      [0, 0, 0, -sp, 0, sp, 0, 0],
      [sp, 0, 0, 0, 0, 0, -sp, 0],
    ]);
  }
  return rho;
}

export function simulateDecoherence(params: KrausNoiseParams): DecoherenceResult {
  const { rho0, alphaR, alphaI, betaR, betaI } = initPureDensity(params);
  const rho = evolveRhoWithScaling(rho0, params, 1.0);

  const r00 = rho[0];
  const r01r = rho[2];
  const r01i = rho[3];
  const r11 = rho[6];

  const rx = 2 * r01r;
  const ry = -2 * r01i;
  const rz = r00 - r11;
  const blochRadius = Math.sqrt(rx * rx + ry * ry + rz * rz);
  const purity = r00 * r00 + r11 * r11 + 2 * (r01r * r01r + r01i * r01i);

  const l1 = Math.max(0, Math.min(1, 0.5 * (1 + blochRadius)));
  const l2 = Math.max(0, Math.min(1, 0.5 * (1 - blochRadius)));
  const entropyBits =
    (l1 > 1e-9 ? -l1 * Math.log2(l1) : 0) + (l2 > 1e-9 ? -l2 * Math.log2(l2) : 0);

  // Fidelity <psi|rho|psi>
  const fidelity =
    (alphaR * alphaR + alphaI * alphaI) * r00 +
    (betaR * betaR + betaI * betaI) * r11 +
    2 * (alphaR * betaR * r01r + alphaR * betaI * r01i);

  const tGrid: number[] = [];
  const purityCurve: number[] = [];
  const coherenceCurve: number[] = [];
  for (let i = 0; i <= 40; i++) {
    const t = (i / 40) * 2.5;
    const rt = evolveRhoWithScaling(rho0, params, t);
    const pur = rt[0] * rt[0] + rt[6] * rt[6] + 2 * (rt[2] * rt[2] + rt[3] * rt[3]);
    const coh = 2 * Math.hypot(rt[2], rt[3]);
    tGrid.push(Number(t.toFixed(2)));
    purityCurve.push(Number(pur.toFixed(4)));
    coherenceCurve.push(Number(coh.toFixed(4)));
  }

  return {
    rho00: Number(r00.toFixed(4)),
    rho11: Number(r11.toFixed(4)),
    rho01r: Number(r01r.toFixed(4)),
    rho01i: Number(r01i.toFixed(4)),
    rx: Number(rx.toFixed(4)),
    ry: Number(ry.toFixed(4)),
    rz: Number(rz.toFixed(4)),
    blochRadius: Number(blochRadius.toFixed(4)),
    purity: Number(purity.toFixed(4)),
    entropyBits: Number(entropyBits.toFixed(4)),
    fidelity: Number(Math.max(0, Math.min(1, fidelity)).toFixed(4)),
    tGrid,
    purityCurve,
    coherenceCurve,
  };
}

// Rotated Surface Code d=3 stabilizers over 3x3 grid indices [0..8]
const SURFACE_STABILIZERS: { id: string; label: string; basis: 'X' | 'Z'; qubits: number[] }[] = [
  { id: 'Z_NW', label: 'Z(0,1,3,4)', basis: 'Z', qubits: [0, 1, 3, 4] },
  { id: 'Z_SE', label: 'Z(4,5,7,8)', basis: 'Z', qubits: [4, 5, 7, 8] },
  { id: 'Z_N', label: 'Z(1,2)', basis: 'Z', qubits: [1, 2] },
  { id: 'Z_S', label: 'Z(6,7)', basis: 'Z', qubits: [6, 7] },
  { id: 'X_NE', label: 'X(1,2,4,5)', basis: 'X', qubits: [1, 2, 4, 5] },
  { id: 'X_SW', label: 'X(3,4,6,7)', basis: 'X', qubits: [3, 4, 6, 7] },
  { id: 'X_W', label: 'X(0,3)', basis: 'X', qubits: [0, 3] },
  { id: 'X_E', label: 'X(5,8)', basis: 'X', qubits: [5, 8] },
];

function errTriggersBasis(err: PauliErr, basis: 'X' | 'Z'): boolean {
  if (basis === 'Z') return err === 'X' || err === 'Y';
  return err === 'Z' || err === 'Y';
}

export function evaluateQecLattice(codeType: QecCodeType, dataErrors: PauliErr[]): QecLatticeState {
  const n = codeType === 'surface9' ? 9 : 3;
  const errs = dataErrors.slice(0, n);
  while (errs.length < n) errs.push('I');

  let defs: { id: string; label: string; basis: 'X' | 'Z'; qubits: number[] }[] = [];
  if (codeType === 'bitflip3') {
    defs = [
      { id: 'S0', label: 'Z₀Z₁', basis: 'Z', qubits: [0, 1] },
      { id: 'S1', label: 'Z₁Z₂', basis: 'Z', qubits: [1, 2] },
    ];
  } else if (codeType === 'phaseflip3') {
    defs = [
      { id: 'S0', label: 'X₀X₁', basis: 'X', qubits: [0, 1] },
      { id: 'S1', label: 'X₁X₂', basis: 'X', qubits: [1, 2] },
    ];
  } else {
    defs = SURFACE_STABILIZERS;
  }

  const syndromes: SyndromeCheck[] = defs.map((d) => {
    const parity = d.qubits.reduce((acc, qi) => (errTriggersBasis(errs[qi], d.basis) ? acc ^ 1 : acc), 0);
    return { ...d, triggered: parity === 1 };
  });

  // Decode single-qubit syndromes cleanly (exact minimum-weight lookup)
  const fixes: { qubit: number; fix: PauliErr }[] = [];
  if (codeType === 'bitflip3' || codeType === 'phaseflip3') {
    const s0 = syndromes[0].triggered;
    const s1 = syndromes[1].triggered;
    const targetBasis: PauliErr = codeType === 'bitflip3' ? 'X' : 'Z';
    if (s0 && !s1) fixes.push({ qubit: 0, fix: targetBasis });
    else if (s0 && s1) fixes.push({ qubit: 1, fix: targetBasis });
    else if (!s0 && s1) fixes.push({ qubit: 2, fix: targetBasis });
  } else {
    const zSig = syndromes.filter((s) => s.basis === 'Z').map((s) => (s.triggered ? '1' : '0')).join('');
    const xSig = syndromes.filter((s) => s.basis === 'X').map((s) => (s.triggered ? '1' : '0')).join('');
    for (let q = 0; q < 9; q++) {
      const qZSig = SURFACE_STABILIZERS.filter((s) => s.basis === 'Z').map((s) => (s.qubits.includes(q) ? '1' : '0')).join('');
      const qXSig = SURFACE_STABILIZERS.filter((s) => s.basis === 'X').map((s) => (s.qubits.includes(q) ? '1' : '0')).join('');
      const needsX = zSig !== '0000' && zSig === qZSig;
      const needsZ = xSig !== '0000' && xSig === qXSig;
      if (needsX && needsZ) fixes.push({ qubit: q, fix: 'Y' });
      else if (needsX) fixes.push({ qubit: q, fix: 'X' });
      else if (needsZ) fixes.push({ qubit: q, fix: 'Z' });
    }
  }

  const numActiveErrors = errs.filter((e) => e !== 'I').length;
  const anySyndrome = syndromes.some((s) => s.triggered);

  let logicalStatus: QecLatticeState['logicalStatus'] = 'clean';
  let summary = 'Zero physical errors active — logical codeword intact.';

  if (numActiveErrors > 0) {
    if (fixes.length > 0 && numActiveErrors <= 1) {
      logicalStatus = 'correctable';
      summary = `Unique syndrome signature locates ${fixes.map((f) => `${f.fix} on d${f.qubit}`).join(', ')}.`;
    } else if (!anySyndrome && numActiveErrors >= 2) {
      logicalStatus = 'logical_fault';
      summary = 'Logical error! Weight >= d errors commute with all stabilizers undetected.';
    } else {
      logicalStatus = numActiveErrors <= 1 ? 'correctable' : 'logical_fault';
      summary =
        fixes.length > 0
          ? `Decoder proposes ${fixes.map((f) => `${f.fix}(d${f.qubit})`).join(', ')}.`
          : `Multi-qubit syndrome (${numActiveErrors} errors) — requires full MWPM graph matching.`;
    }
  }

  return {
    codeType,
    dataErrors: errs,
    syndromes,
    suggestedFixes: fixes,
    logicalStatus,
    summary,
  };
}

export function multiplyPaulis(a: PauliErr, b: PauliErr): PauliErr {
  if (a === 'I') return b;
  if (b === 'I') return a;
  if (a === b) return 'I';
  if ((a === 'X' && b === 'Z') || (a === 'Z' && b === 'X')) return 'Y';
  if ((a === 'X' && b === 'Y') || (a === 'Y' && b === 'X')) return 'Z';
  return 'X';
}
