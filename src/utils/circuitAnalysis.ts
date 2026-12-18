import { CircuitComponent, stepCircuitSimulation } from './circuitSolver';

export interface BodeSweepResult {
  freqs: number[];
  magDb: number[];
  phaseDeg: number[];
  cutoff3dbHz: number | null;
  peakFreqHz: number;
  peakDb: number;
  dcGainDb: number;
  sourceLabel: string;
  outputLabel: string;
  error?: string;
}

export interface LogicWaveformTrack {
  id: string;
  name: string;
  kind: 'clk' | 'in' | 'out';
  bits: number[];
}

export interface TruthTableData {
  inputHeaders: string[];
  outputHeaders: string[];
  rows: { inputs: number[]; outputs: number[] }[];
  detectedLaw: string | null;
}

export interface LogicAnalysisResult {
  tracks: LogicWaveformTrack[];
  truthTable: TruthTableData | null;
  hasInputsOrOutputs: boolean;
}

export interface NodalKclEquation {
  nodeId: number;
  voltage: number;
  kclLatex: string;
}

export interface TheveninSummary {
  targetLabel: string;
  vth: number;
  rth: number;
  isc: number;
  latex: string;
}

export interface NodalTheveninResult {
  nodeCount: number;
  nodeVoltages: { nodeId: number; voltage: number }[];
  kclEquations: NodalKclEquation[];
  thevenin: TheveninSummary | null;
  error?: string;
}

interface NetlistTopology {
  numNodes: number;
  getNode: (x: number, y: number) => number;
  anchorSrc: CircuitComponent | undefined;
}

function buildNetlistTopology(comps: CircuitComponent[]): NetlistTopology {
  const parent = new Map<string, string>();
  const register = (k: string) => {
    if (!parent.has(k)) parent.set(k, k);
  };
  const find = (k: string): string => {
    if (!parent.has(k)) {
      parent.set(k, k);
      return k;
    }
    let cur = k;
    let guard = 0;
    while (guard++ < 500) {
      const p = parent.get(cur);
      if (p === undefined || p === cur) break;
      cur = p;
    }
    return cur;
  };
  const union = (a: string, b: string) => {
    register(a);
    register(b);
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent.set(rb, ra);
  };

  const netTags = new Map<string, string>();
  for (const c of comps) {
    if (c.type === 'text') continue;
    const k1 = ptKey(c.x1, c.y1);
    const k2 = ptKey(c.x2, c.y2);
    register(k1);
    register(k2);
    if (c.x3 !== undefined && c.y3 !== undefined) register(ptKey(c.x3, c.y3));
    if (c.pins) c.pins.forEach((p) => register(ptKey(p.x, p.y)));
    if (c.type === 'wire' || c.type === 'probe') union(k1, k2);
    if (c.type === 'net_label' && c.netTag) {
      const fk = netTags.get(c.netTag);
      if (fk) union(k1, fk);
      else netTags.set(c.netTag, k1);
    }
  }

  const anchorSrc =
    comps.find((c) => (c.type === 'ac_source' || c.type === 'rail') && c.wave === 'ac') ||
    comps.find((c) => c.type === 'ac_source' || c.type === 'dc_source' || c.type === 'rail' || c.type === 'clock_source');

  const groundRoots = new Set<string>();
  for (const c of comps) {
    if (c.type === 'ground') groundRoots.add(find(ptKey(c.x1, c.y1)));
  }
  if (groundRoots.size === 0 && anchorSrc && anchorSrc.type !== 'rail' && anchorSrc.type !== 'logic_input') {
    groundRoots.add(find(ptKey(anchorSrc.x1, anchorSrc.y1)));
  }

  const nodeIndex = new Map<string, number>();
  let numNodes = 0;
  for (const k of parent.keys()) {
    const r = find(k);
    if (!groundRoots.has(r) && !nodeIndex.has(r)) {
      nodeIndex.set(r, numNodes++);
    }
  }

  const getNode = (x: number, y: number): number => {
    const r = find(ptKey(x, y));
    return groundRoots.has(r) ? -1 : (nodeIndex.get(r) ?? -1);
  };

  return { numNodes, getNode, anchorSrc };
}

function ptKey(x: number, y: number): string {
  return `${Math.round(x)},${Math.round(y)}`;
}

function cloneComps(comps: CircuitComponent[]): CircuitComponent[] {
  return comps.map((c) => ({
    ...c,
    pins: c.pins ? c.pins.map((p) => ({ ...p })) : undefined,
    pinVoltages: undefined,
    prevVoltage: 0,
    prevCurrent: 0,
    dffQ: false,
    lastClk: false,
  }));
}

/**
 * Solve complex linear system (Ar + j*Ai) * (xr + j*xi) = (br + j*bi)
 * using partial-pivoted Gaussian elimination directly in complex arithmetic.
 */
function solveComplexLinearSystem(
  Ar: number[][],
  Ai: number[][],
  br: number[],
  bi: number[]
): { xr: number[]; xi: number[] } {
  const n = br.length;
  if (n === 0) return { xr: [], xi: [] };
  const mr = Ar.map((r) => r.slice());
  const mi = Ai.map((r) => r.slice());
  const vr = br.slice();
  const vi = bi.slice();

  for (let col = 0; col < n; col++) {
    let pivot = col;
    let maxMag = mr[col][col] ** 2 + mi[col][col] ** 2;
    for (let r = col + 1; r < n; r++) {
      const m = mr[r][col] ** 2 + mi[r][col] ** 2;
      if (m > maxMag) {
        maxMag = m;
        pivot = r;
      }
    }
    if (maxMag < 1e-18) {
      mr[col][col] += 1e-9;
    }
    if (pivot !== col) {
      [mr[col], mr[pivot]] = [mr[pivot], mr[col]];
      [mi[col], mi[pivot]] = [mi[pivot], mi[col]];
      [vr[col], vr[pivot]] = [vr[pivot], vr[col]];
      [vi[col], vi[pivot]] = [vi[pivot], vi[col]];
    }

    const dr = mr[col][col];
    const di = mi[col][col];
    const d2 = dr * dr + di * di || 1e-18;

    for (let r = col + 1; r < n; r++) {
      const nr = mr[r][col];
      const ni = mi[r][col];
      if (nr === 0 && ni === 0) continue;
      // factor = (nr + j*ni) / (dr + j*di)
      const fr = (nr * dr + ni * di) / d2;
      const fi = (ni * dr - nr * di) / d2;
      for (let c = col; c < n; c++) {
        const cr = mr[col][c];
        const ci = mi[col][c];
        if (cr === 0 && ci === 0) continue;
        mr[r][c] -= fr * cr - fi * ci;
        mi[r][c] -= fr * ci + fi * cr;
      }
      vr[r] -= fr * vr[col] - fi * vi[col];
      vi[r] -= fr * vi[col] + fi * vr[col];
    }
  }

  const xr = new Array(n).fill(0);
  const xi = new Array(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    let sr = vr[r];
    let si = vi[r];
    for (let c = r + 1; c < n; c++) {
      sr -= mr[r][c] * xr[c] - mi[r][c] * xi[c];
      si -= mr[r][c] * xi[c] + mi[r][c] * xr[c];
    }
    const dr = mr[r][r];
    const di = mi[r][r];
    const d2 = dr * dr + di * di;
    if (d2 > 1e-20) {
      xr[r] = (sr * dr + si * di) / d2;
      xi[r] = (si * dr - sr * di) / d2;
    }
  }
  return { xr, xi };
}

/**
 * Small-Signal Complex MNA Frequency Sweep across ANY active or passive filter schematic.
 */
export function runAcFrequencySweep(
  comps: CircuitComponent[],
  selectedOutputId?: string | null,
  fStart = 10,
  fEnd = 100000,
  points = 88
): BodeSweepResult {
  const { numNodes, getNode, anchorSrc: acSrc } = buildNetlistTopology(comps);

  if (!acSrc || numNodes === 0 || numNodes > 90) {
    return {
      freqs: [],
      magDb: [],
      phaseDeg: [],
      cutoff3dbHz: null,
      peakFreqHz: 0,
      peakDb: 0,
      dcGainDb: 0,
      sourceLabel: acSrc?.label || 'None',
      outputLabel: 'None',
      error: !acSrc
        ? 'No voltage source detected in circuit for AC sweep.'
        : numNodes > 90
          ? 'Circuit too large for dense complex sweep; select an analog/filter circuit.'
          : 'No active circuit nodes detected.',
    };
  }

  // Pick output measurement component
  const outComp =
    (selectedOutputId ? comps.find((c) => c.id === selectedOutputId) : undefined) ||
    comps.find((c) => c.type === 'probe') ||
    comps.find((c) => c.type === 'opamp') ||
    comps.find((c) => c.type === 'capacitor') ||
    comps.find((c) => c.type === 'resistor');

  const outNode = outComp
    ? outComp.type === 'opamp' && outComp.x3 !== undefined && outComp.y3 !== undefined
      ? getNode(outComp.x3, outComp.y3)
      : getNode(outComp.x1, outComp.y1) >= 0 && outComp.type !== 'resistor'
        ? getNode(outComp.x1, outComp.y1)
        : (() => {
            const na = getNode(outComp.x1, outComp.y1);
            const nb = getNode(outComp.x2, outComp.y2);
            return nb >= 0 && na !== getNode(acSrc.x2, acSrc.y2) ? nb : na >= 0 ? na : nb;
          })()
    : -1;

  // All independent voltage sources; acSrc gets V = 1+0j, other DC rails get 0V AC small-signal ground
  const vSrcs: { n1: number; n2: number; acMag: number }[] = [];
  for (const c of comps) {
    if (c.type === 'ac_source' || c.type === 'dc_source' || c.type === 'clock_source') {
      vSrcs.push({ n1: getNode(c.x1, c.y1), n2: getNode(c.x2, c.y2), acMag: c.id === acSrc.id ? 1.0 : 0.0 });
    } else if (c.type === 'rail') {
      vSrcs.push({ n1: -1, n2: getNode(c.x1, c.y1), acMag: c.id === acSrc.id ? 1.0 : 0.0 });
    }
  }

  const dim = numNodes + vSrcs.length;
  const logMin = Math.log10(fStart);
  const logMax = Math.log10(fEnd);
  const freqs: number[] = [];
  const magDb: number[] = [];
  const phaseDeg: number[] = [];

  for (let p = 0; p < points; p++) {
    const f = 10 ** (logMin + (p / (points - 1)) * (logMax - logMin));
    const w = 2 * Math.PI * f;
    freqs.push(f);

    const Ar = Array.from({ length: dim }, () => new Array(dim).fill(0));
    const Ai = Array.from({ length: dim }, () => new Array(dim).fill(0));
    const br = new Array(dim).fill(0);
    const bi = new Array(dim).fill(0);

    for (let i = 0; i < numNodes; i++) Ar[i][i] += 1e-9;

    const stampY = (n1: number, n2: number, yr: number, yi: number) => {
      if (n1 >= 0) {
        Ar[n1][n1] += yr;
        Ai[n1][n1] += yi;
      }
      if (n2 >= 0) {
        Ar[n2][n2] += yr;
        Ai[n2][n2] += yi;
      }
      if (n1 >= 0 && n2 >= 0) {
        Ar[n1][n2] -= yr;
        Ai[n1][n2] -= yi;
        Ar[n2][n1] -= yr;
        Ai[n2][n1] -= yi;
      }
    };

    for (const c of comps) {
      if (c.type === 'text' || c.type === 'wire' || c.type === 'ground' || c.type === 'probe' || c.type === 'net_label') continue;
      const n1 = getNode(c.x1, c.y1);
      const n2 = getNode(c.x2, c.y2);
      const n3 = c.x3 !== undefined && c.y3 !== undefined ? getNode(c.x3, c.y3) : -1;

      if (c.type === 'resistor' || c.type === 'lamp' || c.type === 'tline') {
        stampY(n1, n2, 1.0 / Math.max(1e-3, c.value || 100), 0);
      } else if (c.type === 'potentiometer') {
        const wiper = Math.max(0.05, Math.min(0.95, c.wiper ?? 0.5));
        const rTot = Math.max(10, c.value);
        stampY(n1, n3, 1.0 / (rTot * wiper), 0);
        stampY(n3, n2, 1.0 / (rTot * (1 - wiper)), 0);
      } else if (c.type === 'capacitor') {
        stampY(n1, n2, 0, w * Math.max(1e-13, c.value));
      } else if (c.type === 'inductor') {
        const rEsr = 0.05;
        const xL = w * Math.max(1e-9, c.value);
        const den = rEsr * rEsr + xL * xL;
        stampY(n1, n2, rEsr / den, -xL / den);
      } else if (c.type === 'switch') {
        stampY(n1, n2, c.state ? 100.0 : 1e-8, 0);
      } else if (c.type === 'diode' || c.type === 'led' || c.type === 'zener') {
        stampY(n1, n2, 0.02, 0);
      } else if (c.type === 'opamp') {
        const gOut = 0.1; // Ro = 10 ohm
        const aol = 5000.0;
        if (n3 >= 0) {
          Ar[n3][n3] += gOut;
          if (n1 >= 0) Ar[n3][n1] -= aol * gOut;
          if (n2 >= 0) Ar[n3][n2] += aol * gOut;
        }
      } else if (c.type === 'npn' || c.type === 'pnp' || c.type === 'mosfet' || c.type === 'pmos') {
        stampY(n1, n3, 1e-4, 0);
        stampY(n2, n3, 0.02, 0);
      }
    }

    vSrcs.forEach((vs, idx) => {
      const mRow = numNodes + idx;
      if (vs.n2 >= 0) {
        Ar[vs.n2][mRow] += 1;
        Ar[mRow][vs.n2] += 1;
      }
      if (vs.n1 >= 0) {
        Ar[vs.n1][mRow] -= 1;
        Ar[mRow][vs.n1] -= 1;
      }
      br[mRow] = vs.acMag;
    });

    const { xr, xi } = solveComplexLinearSystem(Ar, Ai, br, bi);
    const vr = outNode >= 0 ? xr[outNode] : 0;
    const vi = outNode >= 0 ? xi[outNode] : 0;
    const mag = Math.max(1e-7, Math.hypot(vr, vi));
    const db = Math.max(-80, Math.min(40, 20 * Math.log10(mag)));
    const ph = (Math.atan2(vi, vr) * 180) / Math.PI;
    magDb.push(db);
    phaseDeg.push(ph);
  }

  let peakIdx = 0;
  for (let i = 1; i < magDb.length; i++) {
    if (magDb[i] > magDb[peakIdx]) peakIdx = i;
  }
  const peakDb = magDb[peakIdx] ?? 0;
  const peakFreqHz = freqs[peakIdx] ?? fStart;
  const dcGainDb = magDb[0] ?? 0;
  const threshold = peakDb - 3.0;
  let cutoff3dbHz: number | null = null;
  for (let i = 1; i < magDb.length; i++) {
    const prevAbove = magDb[i - 1] >= threshold;
    const curBelow = magDb[i] < threshold;
    const prevBelow = magDb[i - 1] <= threshold;
    const curAbove = magDb[i] > threshold;
    if ((prevAbove && curBelow) || (prevBelow && curAbove)) {
      cutoff3dbHz = (freqs[i - 1] + freqs[i]) / 2;
      break;
    }
  }

  return {
    freqs,
    magDb,
    phaseDeg,
    cutoff3dbHz,
    peakFreqHz,
    peakDb,
    dcGainDb,
    sourceLabel: acSrc.label || acSrc.type.toUpperCase(),
    outputLabel: outComp ? `${outComp.label || outComp.type.toUpperCase()}` : 'Node',
  };
}

/**
 * Digital Logic Timing Waveform Simulator + Exhaustive MNA Truth-Table Auto-Generator.
 */
export function runDigitalLogicAnalyzer(comps: CircuitComponent[]): LogicAnalysisResult {
  const inputs = comps
    .filter((c) => c.type === 'logic_input')
    .sort((a, b) => a.y1 - b.y1 || a.x1 - b.x1);
  const clocks = comps.filter(
    (c) => (c.type === 'clock_source' || c.type === 'rail') && (c.wave === 'square' || c.wave === 'pulse' || c.type === 'clock_source')
  );
  const outputs = comps
    .filter((c) => c.type === 'logic_output' || c.type === 'probe')
    .sort((a, b) => a.y1 - b.y1 || a.x1 - b.x1);

  if (inputs.length === 0 && clocks.length === 0 && outputs.length === 0) {
    return { tracks: [], truthTable: null, hasInputsOrOutputs: false };
  }

  // 1. Build 32-cycle digital timing diagram traces
  const sim = cloneComps(comps);
  const simIns = sim.filter((c) => c.type === 'logic_input').sort((a, b) => a.y1 - b.y1 || a.x1 - b.x1);
  const simClks = sim.filter(
    (c) => (c.type === 'clock_source' || c.type === 'rail') && (c.wave === 'square' || c.wave === 'pulse' || c.type === 'clock_source')
  );
  const simOuts = sim.filter((c) => c.type === 'logic_output' || c.type === 'probe').sort((a, b) => a.y1 - b.y1 || a.x1 - b.x1);

  const trackedClks = simClks.slice(0, 2);
  const trackedIns = simIns.slice(0, 4);
  const trackedOuts = simOuts.slice(0, 6);

  const tracks: LogicWaveformTrack[] = [
    ...trackedClks.map((c, idx) => ({ id: c.id, name: c.label || `CLK${idx || ''}`, kind: 'clk' as const, bits: [] })),
    ...trackedIns.map((c, idx) => ({ id: c.id, name: `IN${idx} (${String.fromCharCode(65 + idx)})`, kind: 'in' as const, bits: [] })),
    ...trackedOuts.map((c, idx) => ({ id: c.id, name: c.label || `OUT${idx}`, kind: 'out' as const, bits: [] })),
  ];

  const stepsCount = 32;
  const clkPeriod = 1 / Math.max(1, trackedClks[0]?.freq ?? 50);
  const simDt = clkPeriod / 8;

  for (let step = 0; step < stepsCount; step++) {
    // If purely combinational (no clocks), cycle binary patterns cleanly every 4 samples
    if (trackedClks.length === 0 && trackedIns.length > 0) {
      const code = Math.floor(step / 2);
      trackedIns.forEach((inp, idx) => {
        inp.state = Boolean((code >> (trackedIns.length - 1 - idx)) & 1);
      });
    }
    for (let sub = 0; sub < 4; sub++) {
      stepCircuitSimulation(sim, (step + (sub + 1) * 0.25) * simDt, Math.min(0.0005, simDt));
    }
    let ti = 0;
    for (const c of trackedClks) {
      tracks[ti++].bits.push((c.v1 ?? 0) >= 2.5 ? 1 : 0);
    }
    for (const inp of trackedIns) {
      tracks[ti++].bits.push(inp.state ? 1 : 0);
    }
    for (const out of trackedOuts) {
      tracks[ti++].bits.push((out.v1 ?? 0) >= 2.5 ? 1 : 0);
    }
  }

  // 2. Exhaustive Truth-Table Auto-Generator for circuits with 1..4 logic_inputs
  let truthTable: TruthTableData | null = null;
  if (inputs.length >= 1 && inputs.length <= 4 && outputs.length >= 1) {
    const kIn = inputs.length;
    const rows: { inputs: number[]; outputs: number[] }[] = [];
    const inputHeaders = inputs.map((_, i) => String.fromCharCode(65 + i));
    const outTargets = outputs.slice(0, 4);

    for (let mask = 0; mask < 1 << kIn; mask++) {
      const ttSim = cloneComps(comps);
      const ttIns = ttSim.filter((c) => c.type === 'logic_input').sort((a, b) => a.y1 - b.y1 || a.x1 - b.x1);
      const ttOuts = ttSim.filter((c) => c.type === 'logic_output' || c.type === 'probe').sort((a, b) => a.y1 - b.y1 || a.x1 - b.x1).slice(0, 4);

      const inBits: number[] = [];
      for (let i = 0; i < kIn; i++) {
        const bit = (mask >> (kIn - 1 - i)) & 1;
        inBits.push(bit);
        ttIns[i].state = bit === 1;
      }
      for (let prop = 0; prop < 6; prop++) {
        stepCircuitSimulation(ttSim, 0.001 * prop, 0.0002);
      }
      const outBits = ttOuts.map((o) => ((o.v1 ?? 0) >= 2.5 ? 1 : 0));
      rows.push({ inputs: inBits, outputs: outBits });
    }

    // Identify classic Boolean gates / Adders from verified truth table
    let detectedLaw: string | null = null;
    const sigs = outTargets.map((_, idx) => rows.map((r) => r.outputs[idx] ?? 0).join(''));
    const sig0 = sigs[0] ?? '';
    const sig1 = sigs[1] ?? '';

    const outputHeaders = outTargets.map((o, i) => {
      if (o.label) return o.label;
      if (kIn === 2 && outTargets.length === 2) {
        if (sigs[i] === '0110' && (sigs[1 - i] === '0001')) return 'Sum';
        if (sigs[i] === '0001' && (sigs[1 - i] === '0110')) return 'Carry';
        return i === 0 ? 'Q0' : 'Q1';
      }
      if (kIn === 3 && outTargets.length >= 2) {
        if (sigs[i] === '01101001') return 'Sum';
        if (sigs[i] === '00010111') return 'Carry';
      }
      return `Y${i + 1}`;
    });

    if (kIn === 1) {
      if (sig0 === '10') detectedLaw = 'NOT (Inverter: Y = Ā)';
      else if (sig0 === '01') detectedLaw = 'Buffer (Identity: Y = A)';
    } else if (kIn === 2) {
      if (outTargets.length >= 2 && sig0 === '0110' && sig1 === '0001') {
        detectedLaw = 'Half Adder Verified (Sum = A ⊕ B, Carry = A · B)';
      } else if (outTargets.length >= 2 && sig0 === '0001' && sig1 === '0110') {
        detectedLaw = 'Half Adder Verified (Carry = A · B, Sum = A ⊕ B)';
      } else if (sig0 === '0001') detectedLaw = 'AND Gate (Y = A · B)';
      else if (sig0 === '1110') detectedLaw = 'NAND Gate (Y = (A · B)̄)';
      else if (sig0 === '0111') detectedLaw = 'OR Gate (Y = A + B)';
      else if (sig0 === '1000') detectedLaw = 'NOR Gate (Y = (A + B)̄)';
      else if (sig0 === '0110') detectedLaw = 'XOR Gate Verified (Y = A ⊕ B)';
      else if (sig0 === '1001') detectedLaw = 'XNOR Gate (Y = (A ⊕ B)̄)';
    } else if (kIn === 3 && outTargets.length >= 2) {
      if ((sig0 === '01101001' && sig1 === '00010111') || (sig1 === '01101001' && sig0 === '00010111')) {
        detectedLaw = 'Full Adder Verified (S = A ⊕ B ⊕ C_in)';
      }
    }

    truthTable = { inputHeaders, outputHeaders, rows, detectedLaw };
  }

  return {
    tracks,
    truthTable,
    hasInputsOrOutputs: tracks.length > 0,
  };
}

function fmtOhm(r: number): string {
  if (r >= 1e6) return `${(r / 1e6).toPrecision(3)}\\,\\text{M}\\Omega`;
  if (r >= 1e3) return `${(r / 1e3).toPrecision(3)}\\,\\text{k}\\Omega`;
  return `${r.toPrecision(3)}\\,\\Omega`;
}

function solveDcMnaSystem(
  comps: CircuitComponent[],
  numNodes: number,
  getNode: (x: number, y: number) => number,
  zeroSources: boolean,
  excludeId?: string | null,
  testCurrentPort?: { n1: number; n2: number; iAmp: number }
): number[] {
  const vSrcs: { n1: number; n2: number; val: number }[] = [];
  for (const c of comps) {
    if (c.id === excludeId) continue;
    if (c.type === 'dc_source' || c.type === 'ac_source' || c.type === 'clock_source') {
      const mag = zeroSources ? 0 : c.type === 'dc_source' ? c.value : (c.bias ?? c.value);
      vSrcs.push({ n1: getNode(c.x1, c.y1), n2: getNode(c.x2, c.y2), val: mag });
    } else if (c.type === 'rail') {
      const mag = zeroSources ? 0 : (c.bias ?? c.value);
      vSrcs.push({ n1: -1, n2: getNode(c.x1, c.y1), val: mag });
    }
  }

  const dim = numNodes + vSrcs.length;
  if (dim === 0) return [];
  const Ar = Array.from({ length: dim }, () => new Array(dim).fill(0));
  const Ai = Array.from({ length: dim }, () => new Array(dim).fill(0));
  const br = new Array(dim).fill(0);
  const bi = new Array(dim).fill(0);

  for (let i = 0; i < numNodes; i++) Ar[i][i] += 1e-8;

  const stampG = (n1: number, n2: number, g: number) => {
    if (n1 >= 0) Ar[n1][n1] += g;
    if (n2 >= 0) Ar[n2][n2] += g;
    if (n1 >= 0 && n2 >= 0) {
      Ar[n1][n2] -= g;
      Ar[n2][n1] -= g;
    }
  };

  for (const c of comps) {
    if (c.id === excludeId) continue;
    if (c.type === 'text' || c.type === 'wire' || c.type === 'ground' || c.type === 'probe' || c.type === 'net_label') continue;
    const n1 = getNode(c.x1, c.y1);
    const n2 = getNode(c.x2, c.y2);
    const n3 = c.x3 !== undefined && c.y3 !== undefined ? getNode(c.x3, c.y3) : -1;

    if (c.type === 'resistor' || c.type === 'lamp' || c.type === 'motor' || c.type === 'tline') {
      stampG(n1, n2, 1.0 / Math.max(1e-3, c.value || 100));
    } else if (c.type === 'potentiometer') {
      const w = Math.max(0.05, Math.min(0.95, c.wiper ?? 0.5));
      const rTot = Math.max(10, c.value);
      stampG(n1, n3, 1.0 / (rTot * w));
      stampG(n3, n2, 1.0 / (rTot * (1 - w)));
    } else if (c.type === 'inductor') {
      stampG(n1, n2, 20.0);
    } else if (c.type === 'switch') {
      stampG(n1, n2, c.state ? 50.0 : 1e-8);
    } else if (c.type === 'current_source' && !zeroSources) {
      if (n1 >= 0) br[n1] -= c.value;
      if (n2 >= 0) br[n2] += c.value;
    } else if (c.type === 'opamp' && n3 >= 0) {
      Ar[n3][n3] += 0.1;
      if (n1 >= 0) Ar[n3][n1] -= 500.0;
      if (n2 >= 0) Ar[n3][n2] += 500.0;
    }
  }

  if (testCurrentPort) {
    if (testCurrentPort.n1 >= 0) br[testCurrentPort.n1] += testCurrentPort.iAmp;
    if (testCurrentPort.n2 >= 0) br[testCurrentPort.n2] -= testCurrentPort.iAmp;
  }

  vSrcs.forEach((vs, idx) => {
    const row = numNodes + idx;
    if (vs.n2 >= 0) {
      Ar[vs.n2][row] += 1;
      Ar[row][vs.n2] += 1;
    }
    if (vs.n1 >= 0) {
      Ar[vs.n1][row] -= 1;
      Ar[row][vs.n1] -= 1;
    }
    br[row] = vs.val;
  });

  const { xr } = solveComplexLinearSystem(Ar, Ai, br, bi);
  return xr.slice(0, numNodes);
}

/**
 * Derive explicit KaTeX KCL nodal equations + Thevenin equivalent (Vth, Rth, Isc)
 * across the selected load component (or the rightmost passive resistor).
 */
export function analyzeNodalAndThevenin(
  comps: CircuitComponent[],
  selectedLoadId?: string | null
): NodalTheveninResult {
  const { numNodes, getNode } = buildNetlistTopology(comps);
  if (numNodes === 0 || numNodes > 36) {
    return {
      nodeCount: numNodes,
      nodeVoltages: [],
      kclEquations: [],
      thevenin: null,
      error:
        numNodes === 0
          ? 'Add components and a ground reference to derive nodal KCL equations.'
          : 'Circuit exceeds 36 nodes; choose a smaller analog schematic for symbolic KCL display.',
    };
  }

  const nodeV = solveDcMnaSystem(comps, numNodes, getNode, false);
  const nodeVoltages = nodeV.map((v, i) => ({ nodeId: i + 1, voltage: v }));

  const kclEquations: NodalKclEquation[] = [];
  for (let ni = 0; ni < Math.min(numNodes, 8); ni++) {
    const fixedTerms: string[] = [];
    const terms: string[] = [];

    for (const c of comps) {
      const n1 = getNode(c.x1, c.y1);
      const n2 = getNode(c.x2, c.y2);
      if ((c.type === 'dc_source' || c.type === 'ac_source' || c.type === 'clock_source') && (n1 === ni || n2 === ni)) {
        const val = c.type === 'dc_source' ? c.value : (c.bias ?? c.value);
        if (n2 === ni && n1 < 0) fixedTerms.push(`V_{${ni + 1}} = ${val.toFixed(2)}\\,\\text{V}`);
        else if (n2 === ni) fixedTerms.push(`V_{${ni + 1}} - V_{${n1 + 1}} = ${val.toFixed(2)}\\,\\text{V}`);
      } else if (c.type === 'rail' && n1 === ni) {
        fixedTerms.push(`V_{${ni + 1}} = ${(c.bias ?? c.value).toFixed(2)}\\,\\text{V}`);
      } else if (c.type === 'resistor' || c.type === 'lamp' || c.type === 'motor') {
        const r = Math.max(1e-3, c.value || 100);
        if (n1 === ni) {
          terms.push(n2 >= 0 ? `\\frac{V_{${ni + 1}} - V_{${n2 + 1}}}{${fmtOhm(r)}}` : `\\frac{V_{${ni + 1}}}{${fmtOhm(r)}}`);
        } else if (n2 === ni) {
          terms.push(n1 >= 0 ? `\\frac{V_{${ni + 1}} - V_{${n1 + 1}}}{${fmtOhm(r)}}` : `\\frac{V_{${ni + 1}}}{${fmtOhm(r)}}`);
        }
      } else if (c.type === 'current_source') {
        if (n1 === ni) terms.push(`+ ${c.value.toFixed(3)}`);
        else if (n2 === ni) terms.push(`- ${c.value.toFixed(3)}`);
      }
    }

    const kclLatex =
      fixedTerms.length > 0
        ? fixedTerms[0]
        : terms.length > 0
          ? `${terms.join(' + ')} = 0 \\;\\Rightarrow\\; V_{${ni + 1}} = ${nodeV[ni].toFixed(3)}\\,\\text{V}`
          : `V_{${ni + 1}} = ${nodeV[ni].toFixed(3)}\\,\\text{V}`;

    kclEquations.push({ nodeId: ni + 1, voltage: nodeV[ni], kclLatex });
  }

  const loadCandidates = comps.filter((c) => c.type === 'resistor' || c.type === 'lamp' || c.type === 'motor');
  const loadComp =
    (selectedLoadId ? loadCandidates.find((c) => c.id === selectedLoadId) : undefined) ||
    loadCandidates[loadCandidates.length - 1];

  let thevenin: TheveninSummary | null = null;
  if (loadComp) {
    const la = getNode(loadComp.x1, loadComp.y1);
    const lb = getNode(loadComp.x2, loadComp.y2);
    const vOpen = solveDcMnaSystem(comps, numNodes, getNode, false, loadComp.id);
    const vth = (la >= 0 ? vOpen[la] : 0) - (lb >= 0 ? vOpen[lb] : 0);

    const vTest = solveDcMnaSystem(comps, numNodes, getNode, true, loadComp.id, { n1: la, n2: lb, iAmp: 1.0 });
    const rthRaw = Math.abs((la >= 0 ? vTest[la] : 0) - (lb >= 0 ? vTest[lb] : 0));
    const rth = Math.max(0.01, Math.min(1e7, rthRaw));
    const isc = vth / rth;
    thevenin = {
      targetLabel: loadComp.label || `${loadComp.type.toUpperCase()} (${loadComp.id}, ${loadComp.value} Ω)`,
      vth,
      rth,
      isc,
      latex: `V_{\\text{th}} = ${vth.toFixed(3)}\\,\\text{V},\\quad R_{\\text{th}} = ${fmtOhm(rth)},\\quad I_N = ${isc.toFixed(4)}\\,\\text{A}`,
    };
  }

  return { nodeCount: numNodes, nodeVoltages, kclEquations, thevenin };
}

/** Export current schematic to standard SPICE .cir netlist format. */
export function exportSpiceNetlist(comps: CircuitComponent[], circuitName: string): string {
  const { getNode } = buildNetlistTopology(comps);
  const lines: string[] = [`* Mind SPICE Netlist - ${circuitName}`];
  const nodeName = (n: number) => (n < 0 ? '0' : `N${n + 1}`);
  const idxMap: Record<string, number> = { R: 1, C: 1, L: 1, V: 1, I: 1, D: 1 };

  for (const c of comps) {
    if (c.type === 'wire' || c.type === 'ground' || c.type === 'probe' || c.type === 'text' || c.type === 'net_label') continue;
    const n1 = nodeName(getNode(c.x1, c.y1));
    const n2 = nodeName(getNode(c.x2, c.y2));
    if (c.type === 'resistor' || c.type === 'lamp') {
      lines.push(`R${idxMap.R++} ${n1} ${n2} ${c.value}`);
    } else if (c.type === 'capacitor') {
      lines.push(`C${idxMap.C++} ${n1} ${n2} ${c.value}`);
    } else if (c.type === 'inductor') {
      lines.push(`L${idxMap.L++} ${n1} ${n2} ${c.value}`);
    } else if (c.type === 'dc_source') {
      lines.push(`V${idxMap.V++} ${n2} ${n1} DC ${c.value}`);
    } else if (c.type === 'rail') {
      if (c.wave === 'ac') lines.push(`V${idxMap.V++} ${n1} 0 SIN(${c.bias ?? 0} ${c.value} ${c.freq ?? 60})`);
      else lines.push(`V${idxMap.V++} ${n1} 0 DC ${c.value}`);
    } else if (c.type === 'ac_source') {
      lines.push(`V${idxMap.V++} ${n2} ${n1} SIN(${c.bias ?? 0} ${c.value} ${c.freq ?? 60})`);
    } else if (c.type === 'clock_source') {
      const half = (0.5 / Math.max(1, c.freq ?? 5)).toFixed(6);
      const per = (1 / Math.max(1, c.freq ?? 5)).toFixed(6);
      lines.push(`V${idxMap.V++} ${n2} ${n1} PULSE(0 ${c.value} 0 1u 1u ${half} ${per})`);
    } else if (c.type === 'current_source') {
      lines.push(`I${idxMap.I++} ${n1} ${n2} DC ${c.value}`);
    } else if (c.type === 'diode' || c.type === 'led' || c.type === 'zener') {
      lines.push(`D${idxMap.D++} ${n1} ${n2} DMOD`);
    }
  }
  lines.push('.model DMOD D(IS=1e-14 N=1.5)');
  lines.push('.tran 0.1m 50m');
  lines.push('.end');
  return lines.join('\n');
}

function parseSpiceValue(token: string): number {
  const m = token.trim().match(/^([-+]?\d*\.?\d+(?:[eE][-+]?\d+)?)\s*(meg|[kmunpf])?/i);
  if (!m) return 100;
  const num = parseFloat(m[1]);
  const suf = (m[2] || '').toLowerCase();
  const mult: Record<string, number> = {
    meg: 1e6,
    k: 1e3,
    m: 1e-3,
    u: 1e-6,
    n: 1e-9,
    p: 1e-12,
    f: 1e-15,
  };
  return num * (mult[suf] ?? 1);
}

/** Parse basic SPICE .cir netlists (R, C, L, V, I, D) onto a clean schematic grid. */
export function importSpiceNetlist(spiceText: string): CircuitComponent[] {
  const lines = spiceText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('*') && !l.startsWith('.'));

  const nodePos = new Map<string, { x: number; y: number }>();
  const getNodeXY = (name: string): { x: number; y: number } => {
    const key = name.toUpperCase();
    if (key === '0' || key === 'GND') return { x: 240, y: 320 };
    if (!nodePos.has(key)) {
      const idx = nodePos.size;
      const col = idx % 5;
      const row = Math.floor(idx / 5);
      nodePos.set(key, { x: 144 + col * 112, y: 128 + row * 96 });
    }
    return nodePos.get(key)!;
  };

  const comps: CircuitComponent[] = [
    { id: 'sp-gnd', type: 'ground', x1: 240, y1: 320, x2: 240, y2: 344, value: 0 },
  ];

  lines.forEach((ln, idx) => {
    const parts = ln.split(/\s+/);
    if (parts.length < 4) return;
    const prefix = parts[0][0].toUpperCase();
    const p1 = getNodeXY(parts[1]);
    const p2 = getNodeXY(parts[2]);
    const rest = parts.slice(3).join(' ');
    const id = `sp-${idx}`;

    if (prefix === 'R') {
      comps.push({ id, type: 'resistor', x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, value: parseSpiceValue(parts[3]), label: parts[0] });
    } else if (prefix === 'C') {
      comps.push({ id, type: 'capacitor', x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, value: parseSpiceValue(parts[3]), label: parts[0] });
    } else if (prefix === 'L') {
      comps.push({ id, type: 'inductor', x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, value: parseSpiceValue(parts[3]), label: parts[0] });
    } else if (prefix === 'D') {
      comps.push({ id, type: 'diode', x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, value: 0.65, label: parts[0] });
    } else if (prefix === 'I') {
      comps.push({ id, type: 'current_source', x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, value: parseSpiceValue(parts[parts.length - 1]), label: parts[0] });
    } else if (prefix === 'V') {
      const sinMatch = rest.match(/SIN\s*\(([^)]+)\)/i);
      if (sinMatch) {
        const args = sinMatch[1].trim().split(/[\s,]+/).map(parseSpiceValue);
        comps.push({
          id,
          type: 'ac_source',
          x1: p2.x,
          y1: p2.y,
          x2: p1.x,
          y2: p1.y,
          bias: args[0] ?? 0,
          value: args[1] ?? 5,
          freq: args[2] ?? 60,
          wave: 'ac',
          label: parts[0],
        });
      } else {
        const dcVal = parseSpiceValue(parts[parts.length - 1]);
        comps.push({ id, type: 'dc_source', x1: p2.x, y1: p2.y, x2: p1.x, y2: p1.y, value: dcVal, wave: 'dc', label: parts[0] });
      }
    }
  });

  return comps;
}

/** Compile a Markdown + LaTeX engineering lab report for the active schematic. */
export function generateCircuitLabReport(
  comps: CircuitComponent[],
  presetName: string,
  completedQuestIds: string[],
  selectedId?: string | null
): string {
  const nodal = analyzeNodalAndThevenin(comps, selectedId);
  const bode = runAcFrequencySweep(comps, selectedId, 10, 100000, 64);
  const logic = runDigitalLogicAnalyzer(comps);
  const bomComps = comps.filter((c) => c.type !== 'wire' && c.type !== 'text' && c.type !== 'ground');

  const lines: string[] = [
    `# Mind Circuit Lab Report — ${presetName}`,
    '',
    `**Components:** ${bomComps.length} active elements | **Quests Solved:** ${completedQuestIds.length}`,
    '',
    '## 1. Bill of Materials & Node Voltages',
    '| ID | Type | Value | V₁ (V) | V₂ (V) | Current (A) |',
    '|---|---|---|---|---|---|',
    ...bomComps.map(
      (c) => `| ${c.id} | ${c.type} | ${c.value} | ${(c.v1 ?? 0).toFixed(3)} | ${(c.v2 ?? 0).toFixed(3)} | ${(c.current ?? 0).toExponential(2)} |`
    ),
    '',
  ];

  if (!nodal.error && nodal.kclEquations.length > 0) {
    lines.push('## 2. Nodal KCL & Thevenin Equivalent');
    nodal.kclEquations.forEach((eq) => {
      lines.push(`- **Node ${eq.nodeId}** ($${eq.voltage.toFixed(3)}\\,\\text{V}$): $$${eq.kclLatex}$$`);
    });
    if (nodal.thevenin) {
      lines.push(`- **Thevenin across ${nodal.thevenin.targetLabel}**: $$${nodal.thevenin.latex}$$`);
    }
    lines.push('');
  }

  if (!bode.error && bode.freqs.length > 0) {
    lines.push('## 3. Complex AC Frequency Response (10 Hz – 100 kHz)');
    lines.push(`- **DC Gain:** ${bode.dcGainDb.toFixed(2)} dB`);
    lines.push(`- **Peak Gain:** ${bode.peakDb.toFixed(2)} dB at ${bode.peakFreqHz.toFixed(1)} Hz`);
    lines.push(`- **−3 dB Cutoff:** ${bode.cutoff3dbHz ? `${bode.cutoff3dbHz.toFixed(2)} Hz` : 'Flat / All-pass'}`);
    lines.push('');
  }

  if (logic.truthTable) {
    lines.push('## 4. Digital Logic Truth Table');
    if (logic.truthTable.detectedLaw) lines.push(`**Verified Function:** ${logic.truthTable.detectedLaw}`);
    lines.push('');
    const hdr = [...logic.truthTable.inputHeaders, ...logic.truthTable.outputHeaders];
    lines.push(`| ${hdr.join(' | ')} |`);
    lines.push(`|${hdr.map(() => '---').join('|')}|`);
    logic.truthTable.rows.forEach((r) => {
      lines.push(`| ${[...r.inputs, ...r.outputs].join(' | ')} |`);
    });
    lines.push('');
  }

  lines.push('## 5. SPICE Netlist (.cir)');
  lines.push('```spice');
  lines.push(exportSpiceNetlist(comps, presetName));
  lines.push('```');
  return lines.join('\n');
}
