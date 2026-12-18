export type CircuitCompType =
  | 'wire'
  | 'ground'
  | 'dc_source'
  | 'ac_source'
  | 'rail'
  | 'current_source'
  | 'clock_source'
  | 'logic_input'
  | 'logic_output'
  | 'net_label'
  | 'resistor'
  | 'potentiometer'
  | 'capacitor'
  | 'inductor'
  | 'transformer'
  | 'tline'
  | 'switch'
  | 'spdt'
  | 'relay'
  | 'diode'
  | 'zener'
  | 'led'
  | 'lamp'
  | 'opamp'
  | 'npn'
  | 'pnp'
  | 'mosfet'
  | 'pmos'
  | 'timer555'
  | 'motor'
  | 'gate_and'
  | 'gate_or'
  | 'gate_xor'
  | 'gate_nand'
  | 'gate_nor'
  | 'gate_not'
  | 'dff'
  | 'ic_chip'
  | 'text'
  | 'probe';

export interface CircuitPin {
  x: number;
  y: number;
  name?: string;
}

export interface CircuitComponent {
  id: string;
  type: CircuitCompType;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  x3?: number;
  y3?: number;
  pins?: CircuitPin[];
  netTag?: string;
  label?: string;
  /** Primary numeric parameter: R(Ω), C(F), L(H), V(V), Zener Vz(V), etc. */
  value: number;
  /** Secondary parameter: AC frequency (Hz), Clock frequency (Hz), Transformer turns ratio, etc. */
  freq?: number;
  /** Phase offset in degrees for 3-phase / multi-phase AC sources */
  phaseDeg?: number;
  /** DC bias / waveform shape / duty cycle for Falstad wave sources */
  bias?: number;
  wave?: 'dc' | 'ac' | 'square' | 'triangle' | 'sawtooth' | 'pulse';
  duty?: number;
  /** Potentiometer wiper ratio (0.05..0.95) */
  wiper?: number;
  /** Switch or Logic Input state */
  state?: boolean;
  /** Dynamic simulation state */
  prevVoltage?: number;
  prevCurrent?: number;
  motorOmega?: number;
  motorAngle?: number;
  dffQ?: boolean;
  lastClk?: boolean;
  /** Computed live readout */
  v1?: number;
  v2?: number;
  v3?: number;
  pinVoltages?: number[];
  current?: number;
}

export interface CircuitMenuNode {
  type: 'submenu' | 'circuit';
  name: string;
  id?: string;
  file?: string;
  items?: CircuitMenuNode[];
}

export interface ScopeChannel {
  compId: string;
  label: string;
  voltageTrace: number[];
  currentTrace: number[];
  maxV: number;
  maxI: number;
}

export interface CircuitPreset {
  id: string;
  category: string;
  categoryPath?: string[];
  name: string;
  description: string;
  timeStep: number; // seconds
  resonantInfo?: string;
  components: CircuitComponent[];
  scopeIds: string[];
}

function solveLinearSystem(A_in: number[][], b_in: number[]): number[] {
  const n = b_in.length;
  if (n === 0) return [];
  const A = A_in.map((row) => row.slice());
  const b = b_in.slice();

  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    let maxVal = Math.abs(A[col][col]);
    for (let r = col + 1; r < n; r++) {
      const av = Math.abs(A[r][col]);
      if (av > maxVal) {
        maxVal = av;
        pivotRow = r;
      }
    }
    if (maxVal < 1e-13) {
      A[col][col] += 1e-9;
    }
    if (pivotRow !== col) {
      const tmpRow = A[col];
      A[col] = A[pivotRow];
      A[pivotRow] = tmpRow;
      const tmpB = b[col];
      b[col] = b[pivotRow];
      b[pivotRow] = tmpB;
    }
    const diag = A[col][col];
    for (let r = col + 1; r < n; r++) {
      const factor = A[r][col] / diag;
      if (Math.abs(factor) < 1e-15) continue;
      for (let c = col; c < n; c++) {
        const ac = A[col][c];
        if (ac !== 0) A[r][c] -= factor * ac;
      }
      b[r] -= factor * b[col];
    }
  }

  const x = new Array(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    let sum = b[r];
    for (let c = r + 1; c < n; c++) {
      sum -= A[r][c] * x[c];
    }
    x[r] = Math.abs(A[r][r]) > 1e-14 ? sum / A[r][r] : 0;
  }
  return x;
}

function ptKey(x: number, y: number): string {
  return `${Math.round(x)},${Math.round(y)}`;
}

/** Advance circuit simulation by one time step dt using Modified Nodal Analysis (MNA). */
export function stepCircuitSimulation(
  comps: CircuitComponent[],
  t: number,
  dt: number
): void {
  // 1. Build Union-Find across all endpoint coordinates and wires
  const parent = new Map<string, string>();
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
    const root = cur;
    cur = k;
    guard = 0;
    while (guard++ < 500) {
      const nxt = parent.get(cur);
      if (nxt === undefined || nxt === root) break;
      parent.set(cur, root);
      cur = nxt;
    }
    return root;
  };
  const union = (a: string, b: string) => {
    if (!parent.has(a)) parent.set(a, a);
    if (!parent.has(b)) parent.set(b, b);
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent.set(rb, ra);
  };
  const register = (k: string) => {
    if (!parent.has(k)) parent.set(k, k);
  };

  // Union-Find register all electrical pins (skip pure text labels)
  const netTags = new Map<string, string>();
  for (const c of comps) {
    if (c.type === 'text') continue;
    const k1 = ptKey(c.x1, c.y1);
    const k2 = ptKey(c.x2, c.y2);
    register(k1);
    register(k2);
    if (c.x3 !== undefined && c.y3 !== undefined) {
      register(ptKey(c.x3, c.y3));
    }
    if (c.pins) {
      for (const p of c.pins) register(ptKey(p.x, p.y));
    }
    if (c.type === 'wire' || c.type === 'probe') {
      union(k1, k2);
    }
    if (c.type === 'net_label' && c.netTag) {
      const firstKey = netTags.get(c.netTag);
      if (firstKey) union(k1, firstKey);
      else netTags.set(c.netTag, k1);
    }
  }

  // Determine ground root(s)
  const groundRoots = new Set<string>();
  for (const c of comps) {
    if (c.type === 'ground') {
      groundRoots.add(find(ptKey(c.x1, c.y1)));
    }
  }
  // Fallback reference if user forgot Ground: only anchor a 2-pin source (rails & logic_inputs already reference -1 ground)
  if (groundRoots.size === 0 && !comps.some((c) => c.type === 'rail' || c.type === 'logic_input')) {
    const src = comps.find(
      (c) =>
        c.type === 'dc_source' ||
        c.type === 'ac_source' ||
        c.type === 'current_source' ||
        c.type === 'clock_source'
    );
    if (src) groundRoots.add(find(ptKey(src.x1, src.y1)));
  }

  const nodeIndex = new Map<string, number>();
  let numNodes = 0;
  for (const k of parent.keys()) {
    const r = find(k);
    if (groundRoots.has(r)) continue;
    if (!nodeIndex.has(r)) {
      nodeIndex.set(r, numNodes++);
    }
  }

  const getNode = (x: number, y: number): number => {
    const r = find(ptKey(x, y));
    if (groundRoots.has(r)) return -1;
    return nodeIndex.get(r) ?? -1;
  };

  const evalWaveform = (c: CircuitComponent): number => {
    const w = c.wave ?? (c.type === 'ac_source' ? 'ac' : c.type === 'clock_source' ? 'square' : 'dc');
    const bias = c.bias ?? 0;
    const amp = c.value ?? 5;
    if (w === 'dc') return amp;
    const f = c.freq ?? 60;
    const ph = ((c.phaseDeg ?? 0) * Math.PI) / 180;
    const cyc = (((t * f + ph / (2 * Math.PI)) % 1) + 1) % 1;
    if (w === 'ac') return bias + amp * Math.sin(2 * Math.PI * f * t + ph);
    if (w === 'square' || w === 'pulse') {
      const duty = c.duty ?? 0.5;
      return cyc < duty ? bias + amp : bias - (c.type === 'clock_source' && bias === 0 ? 0 : amp);
    }
    if (w === 'triangle') return bias + amp * (1 - 4 * Math.abs(Math.round(cyc - 0.25) - (cyc - 0.25)));
    if (w === 'sawtooth') return bias + amp * (2 * cyc - 1);
    return amp;
  };

  // Identify voltage sources (MNA extra current variables)
  const vSources: { comp: CircuitComponent; n1: number; n2: number; voltage: number }[] = [];
  for (const c of comps) {
    if (c.type === 'text') continue;
    const n1 = getNode(c.x1, c.y1);
    const n2 = getNode(c.x2, c.y2);
    if (c.type === 'dc_source' || c.type === 'ac_source') {
      vSources.push({ comp: c, n1, n2, voltage: evalWaveform(c) });
    } else if (c.type === 'rail') {
      vSources.push({ comp: c, n1: -1, n2: n1, voltage: evalWaveform(c) });
    } else if (c.type === 'transformer') {
      const ratio = c.freq ?? 1.0;
      const vPri = (c.v1 ?? 0) - (c.v2 ?? 0);
      if (c.pins && c.pins.length >= 4) {
        const nS1 = getNode(c.pins[2].x, c.pins[2].y);
        const nS2 = getNode(c.pins[3].x, c.pins[3].y);
        vSources.push({ comp: c, n1: nS2, n2: nS1, voltage: vPri * ratio });
      } else {
        const nSec = getNode(c.x3 ?? c.x2, c.y3 ?? c.y2);
        vSources.push({ comp: c, n1: -1, n2: nSec, voltage: vPri * ratio });
      }
    } else if (c.type === 'clock_source') {
      vSources.push({ comp: c, n1, n2, voltage: evalWaveform(c) });
    } else if (c.type === 'logic_input') {
      vSources.push({ comp: c, n1: -1, n2: n1, voltage: c.state ? 5.0 : 0.0 });
    } else if (c.type === 'timer555' && c.pins && c.pins.length >= 6) {
      const vThr = c.prevVoltage ?? 0;
      const vTrig = c.v3 ?? 5.0;
      const vVcc = Math.max(3.3, (c.v2 ?? 0) > 1.0 ? (c.v2 ?? 5.0) : c.value || 5.0);
      const qCur = c.dffQ ?? false;
      const qNext = vTrig < vVcc / 3.0 ? true : vThr > (2.0 * vVcc) / 3.0 ? false : qCur;
      c.dffQ = qNext;
      const nOut = getNode(c.pins[4].x, c.pins[4].y);
      const nGnd = getNode(c.pins[5].x, c.pins[5].y);
      vSources.push({ comp: c, n1: nGnd, n2: nOut, voltage: qNext ? vVcc - 0.4 : 0.1 });
    }
  }

  // Digital Logic Gates act as single-ended 5V/0V drivers at pin 3 (or pin 2 for NOT)
  const digitalOutputs: { comp: CircuitComponent; nOut: number; voltage: number }[] = [];
  for (const c of comps) {
    if (
      c.type === 'gate_and' ||
      c.type === 'gate_or' ||
      c.type === 'gate_xor' ||
      c.type === 'gate_nand' ||
      c.type === 'gate_nor' ||
      c.type === 'dff'
    ) {
      const ins =
        c.pinVoltages && c.pinVoltages.length >= 2
          ? c.pinVoltages.map((v) => v >= 2.5)
          : [(c.v1 ?? 0) >= 2.5, (c.v2 ?? 0) >= 2.5];
      let out = false;
      if (c.type === 'gate_and') out = ins.every(Boolean);
      else if (c.type === 'gate_or') out = ins.some(Boolean);
      else if (c.type === 'gate_xor') out = ins.filter(Boolean).length % 2 === 1;
      else if (c.type === 'gate_nand') out = !ins.every(Boolean);
      else if (c.type === 'gate_nor') out = !ins.some(Boolean);
      else if (c.type === 'dff') {
        const va = (c.v1 ?? 0) >= 2.5;
        const clk = (c.v2 ?? 0) >= 2.5;
        if (clk && !c.lastClk) c.dffQ = va;
        c.lastClk = clk;
        out = Boolean(c.dffQ);
      }
      const nOut = getNode(c.x3 ?? c.x2, c.y3 ?? c.y2);
      digitalOutputs.push({ comp: c, nOut, voltage: out ? 5.0 : 0.0 });
      if (c.type === 'dff') {
        const nQBar = getNode(c.x3 ?? c.x2, c.y1 + 64);
        if (nQBar >= 0 && nQBar !== nOut) {
          digitalOutputs.push({ comp: c, nOut: nQBar, voltage: !out ? 5.0 : 0.0 });
        }
      }
    } else if (c.type === 'gate_not') {
      const va = (c.v1 ?? 0) >= 2.5;
      const nOut = getNode(c.x2, c.y2);
      digitalOutputs.push({ comp: c, nOut, voltage: !va ? 5.0 : 0.0 });
    }
  }

  const totalV = vSources.length + digitalOutputs.length;
  const dim = numNodes + totalV;
  if (dim === 0) return;

  let sol = new Array(dim).fill(0);

  if (dim > 75) {
    // Fast O(V + E) Sparse Nodal & Digital Gate Relaxation for large ICs (e.g. 74181 ALU, TD4 CPU, Grid2)
    for (const c of comps) {
      if (c.type === 'text') continue;
      const n1 = getNode(c.x1, c.y1);
      const n2 = getNode(c.x2, c.y2);
      if (n1 >= 0 && c.v1 !== undefined) sol[n1] = c.v1;
      if (n2 >= 0 && c.v2 !== undefined) sol[n2] = c.v2;
    }
    const gSum = new Float64Array(numNodes);
    const iSum = new Float64Array(numNodes);
    for (let pass = 0; pass < 4; pass++) {
      gSum.fill(1e-7);
      iSum.fill(0);
      const accum = (n1: number, n2: number, g: number, iEq: number = 0) => {
        const v2v = n2 >= 0 ? sol[n2] : 0;
        const v1v = n1 >= 0 ? sol[n1] : 0;
        if (n1 >= 0) {
          gSum[n1] += g;
          iSum[n1] += g * v2v - iEq;
        }
        if (n2 >= 0) {
          gSum[n2] += g;
          iSum[n2] += g * v1v + iEq;
        }
      };
      for (const c of comps) {
        if (c.type === 'text' || c.type === 'wire' || c.type === 'ground' || c.type === 'probe' || c.type === 'net_label') continue;
        const n1 = getNode(c.x1, c.y1);
        const n2 = getNode(c.x2, c.y2);
        const n3 = c.x3 !== undefined && c.y3 !== undefined ? getNode(c.x3, c.y3) : -1;
        if (c.type === 'resistor' || c.type === 'lamp' || c.type === 'tline') {
          accum(n1, n2, 1.0 / Math.max(1e-3, c.value || 100));
        } else if (c.type === 'capacitor') {
          const gC = Math.max(1e-12, c.value) / dt;
          accum(n1, n2, gC, -(gC * (c.prevVoltage ?? 0)));
        } else if (c.type === 'inductor') {
          const gL = dt / Math.max(1e-9, c.value);
          accum(n1, n2, gL, c.prevCurrent ?? 0);
        } else if (c.type === 'switch') {
          accum(n1, n2, c.state ? 50.0 : 1e-7);
        } else if (c.type === 'mosfet' || c.type === 'pmos') {
          const v1v = n1 >= 0 ? sol[n1] : 0;
          const v3v = n3 >= 0 ? sol[n3] : 0;
          const on = c.type === 'pmos' ? -(v1v - v3v) > (c.value || 1.5) : (v1v - v3v) > (c.value || 1.5);
          accum(n2, n3, on ? 0.5 : 1e-7);
        } else if (c.type === 'diode' || c.type === 'led' || c.type === 'zener') {
          const vd = (n1 >= 0 ? sol[n1] : 0) - (n2 >= 0 ? sol[n2] : 0);
          accum(n1, n2, vd > 0.65 ? 0.2 : 1e-7);
        } else if (c.type === 'ic_chip') {
          accum(n1, n2, 1e-4);
        }
      }
      for (let i = 0; i < numNodes; i++) {
        sol[i] = iSum[i] / gSum[i];
      }
      for (const vs of vSources) {
        if (vs.n2 >= 0) sol[vs.n2] = (vs.n1 >= 0 ? sol[vs.n1] : 0) + vs.voltage;
      }
      for (const dout of digitalOutputs) {
        if (dout.nOut >= 0) sol[dout.nOut] = dout.voltage;
      }
    }
  } else {
    // Full Exact Dense MNA Solver for small & medium analog/mixed circuits (dim <= 75)
    const iters = comps.some(
      (c) =>
        c.type === 'diode' ||
        c.type === 'zener' ||
        c.type === 'led' ||
        c.type === 'npn' ||
        c.type === 'pnp' ||
        c.type === 'mosfet' ||
        c.type === 'pmos'
    )
      ? 2
      : 1;

    for (let iter = 0; iter < iters; iter++) {
      const A: number[][] = Array.from({ length: dim }, () => new Array(dim).fill(0));
      const b: number[] = new Array(dim).fill(0);

    // Subtle gmin to ground for numerical stability on floating nodes
    for (let i = 0; i < numNodes; i++) {
      A[i][i] += 1e-9;
    }

    const stampG = (n1: number, n2: number, g: number) => {
      if (n1 >= 0) A[n1][n1] += g;
      if (n2 >= 0) A[n2][n2] += g;
      if (n1 >= 0 && n2 >= 0) {
        A[n1][n2] -= g;
        A[n2][n1] -= g;
      }
    };

    const stampI = (n1: number, n2: number, currentVal: number) => {
      // current flowing from n1 -> n2
      if (n1 >= 0) b[n1] -= currentVal;
      if (n2 >= 0) b[n2] += currentVal;
    };

    const nodeV = (n: number) => (n >= 0 ? (iter === 0 ? 0 : sol[n]) : 0);

    for (const c of comps) {
      const n1 = getNode(c.x1, c.y1);
      const n2 = getNode(c.x2, c.y2);
      const n3 = c.x3 !== undefined && c.y3 !== undefined ? getNode(c.x3, c.y3) : -1;

      if (c.type === 'text') continue;
      if (c.type === 'resistor' || c.type === 'lamp') {
        stampG(n1, n2, 1.0 / Math.max(1e-3, c.value || 100));
      } else if (c.type === 'tline') {
        stampG(n1, n2, 1.0 / Math.max(5.0, c.value || 50));
      } else if (c.type === 'potentiometer') {
        const w = Math.max(0.05, Math.min(0.95, c.wiper ?? 0.5));
        const rTotal = Math.max(10, c.value);
        stampG(n1, n3, 1.0 / (rTotal * w));
        stampG(n3, n2, 1.0 / (rTotal * (1 - w)));
      } else if (c.type === 'current_source') {
        stampI(n1, n2, c.value);
      } else if (c.type === 'transformer') {
        stampG(n1, n2, 1.0 / Math.max(10, c.value || 100));
      } else if (c.type === 'switch') {
        stampG(n1, n2, c.state ? 100.0 : 1e-8);
      } else if (c.type === 'spdt') {
        const t0 = n2;
        const t1 = n3;
        stampG(n1, c.state ? t0 : t1, 100.0);
        stampG(n1, c.state ? t1 : t0, 1e-8);
      } else if (c.type === 'relay' && c.pins && c.pins.length >= 5) {
        stampG(n1, n2, 1.0 / Math.max(10, c.value || 20));
        const nCom = getNode(c.pins[2].x, c.pins[2].y);
        const nNc = getNode(c.pins[3].x, c.pins[3].y);
        const nNo = getNode(c.pins[4].x, c.pins[4].y);
        const energized = Math.abs((c.v1 ?? 0) - (c.v2 ?? 0)) >= 2.0;
        c.state = energized;
        stampG(nCom, energized ? nNo : nNc, 100.0);
        stampG(nCom, energized ? nNc : nNo, 1e-8);
      } else if (c.type === 'timer555' && c.pins && c.pins.length >= 6) {
        const nDis = getNode(c.pins[0].x, c.pins[0].y);
        const nGnd = getNode(c.pins[5].x, c.pins[5].y);
        stampG(nDis, nGnd, c.dffQ ? 1e-8 : 0.2);
      } else if (c.type === 'npn' || c.type === 'pnp') {
        const vbe = iter === 0 ? (c.v1 ?? 0) - (c.v3 ?? 0) : nodeV(n1) - nodeV(n3);
        const active = c.type === 'pnp' ? -vbe > 0.6 : vbe > 0.6;
        const fwd = c.type === 'pnp' ? -vbe : vbe;
        if (active) {
          stampG(n1, n3, 0.002);
          if (c.type === 'npn') stampI(n3, n1, 0.002 * 0.6);
          else stampI(n1, n3, 0.002 * 0.6);
          stampG(n2, n3, Math.min(0.25, (fwd - 0.6) * 0.4));
        } else {
          stampG(n1, n3, 1e-7);
          stampG(n2, n3, 1e-7);
        }
      } else if (c.type === 'mosfet' || c.type === 'pmos') {
        const vgs = iter === 0 ? (c.v1 ?? 0) - (c.v3 ?? 0) : nodeV(n1) - nodeV(n3);
        const vth = c.value || 1.5;
        const on = c.type === 'pmos' ? -vgs > vth : vgs > vth;
        stampG(n2, n3, on ? 0.5 : 1e-7);
      } else if (c.type === 'capacitor') {
        const gC = Math.max(1e-12, c.value) / dt;
        const vPrev = c.prevVoltage ?? 0;
        stampG(n1, n2, gC);
        stampI(n2, n1, gC * vPrev); // eq current enters n1 from n2 so i_C = gC*(v1-v2) - gC*vPrev
      } else if (c.type === 'inductor') {
        const gL = dt / Math.max(1e-9, c.value);
        const iPrev = c.prevCurrent ?? 0;
        stampG(n1, n2, gL);
        stampI(n1, n2, iPrev);
      } else if (c.type === 'motor') {
        // DC motor: armature R = 4Ω, back-EMF = ke * omega
        const Ra = Math.max(0.5, c.value || 4);
        const ke = 0.25;
        const eb = ke * (c.motorOmega ?? 0);
        const gM = 1.0 / Ra;
        stampG(n1, n2, gM);
        // Back-EMF acts as opposing source: current = (v1 - v2 - eb) / Ra
        stampI(n2, n1, eb * gM);
      } else if (c.type === 'diode' || c.type === 'led' || c.type === 'zener') {
        const vd = (iter === 0 ? c.prevVoltage ?? 0 : nodeV(n1) - nodeV(n2));
        const vf = c.type === 'led' ? 1.9 : 0.65;
        const vz = c.type === 'zener' ? Math.max(1.5, c.value || 5.1) : 1e6;
        if (vd > vf) {
          const gOn = 0.2; // 5 ohm dynamic resistance
          stampG(n1, n2, gOn);
          stampI(n2, n1, gOn * vf);
        } else if (vd < -vz) {
          const gRev = 0.2;
          stampG(n1, n2, gRev);
          stampI(n1, n2, gRev * vz);
        } else {
          stampG(n1, n2, 1e-7);
        }
        // Already stamped npn/pnp/mosfet/pmos above! Keep capacitor/inductor/motor/diode/opamp cleanly below:
      } else if (c.type === 'ic_chip') {
        stampG(n1, n2, 1e-4);
        if (n3 >= 0) stampG(n2, n3, 1e-4);
      } else if (c.type === 'opamp') {
        // p1 = (+), p2 = (-), p3 = output; Norton VCVS with Ro = 10 ohm, Aol = 5000
        const ro = 10.0;
        const gOut = 1.0 / ro;
        const aol = 5000.0;
        if (n3 >= 0) {
          A[n3][n3] += gOut;
          if (n1 >= 0) A[n3][n1] -= aol * gOut;
          if (n2 >= 0) A[n3][n2] += aol * gOut;
        }
      }
    }

    // Stamp voltage sources
    vSources.forEach((vs, idx) => {
      const mRow = numNodes + idx;
      if (vs.n2 >= 0) {
        A[vs.n2][mRow] += 1;
        A[mRow][vs.n2] += 1;
      }
      if (vs.n1 >= 0) {
        A[vs.n1][mRow] -= 1;
        A[mRow][vs.n1] -= 1;
      }
      b[mRow] = vs.voltage;
    });

      // Stamp digital outputs
      digitalOutputs.forEach((dout, idx) => {
        const mRow = numNodes + vSources.length + idx;
        if (dout.nOut >= 0) {
          A[dout.nOut][mRow] += 1;
          A[mRow][dout.nOut] += 1;
        }
        b[mRow] = dout.voltage;
      });

      sol = solveLinearSystem(A, b);
    }
  }

  // Update node voltages & branch currents on every component
  const getSolvedV = (n: number) => (n >= 0 ? sol[n] : 0);

  for (const c of comps) {
    if (c.type === 'text') continue;
    const n1 = getNode(c.x1, c.y1);
    const n2 = getNode(c.x2, c.y2);
    const v1 = getSolvedV(n1);
    const v2 = c.type === 'rail' || c.type === 'probe' || c.type === 'logic_output' || c.type === 'logic_input' || c.type === 'net_label' ? v1 : getSolvedV(n2);
    c.v1 = v1;
    c.v2 = v2;
    if (c.x3 !== undefined && c.y3 !== undefined) {
      c.v3 = getSolvedV(getNode(c.x3, c.y3));
    }
    if (c.pins && c.pins.length > 0 && c.type !== 'timer555') {
      c.pinVoltages = c.pins.map((p) => getSolvedV(getNode(p.x, p.y)));
    }
    if (c.type === 'timer555' && c.pins && c.pins.length >= 6) {
      c.v1 = getSolvedV(getNode(c.pins[0].x, c.pins[0].y));
      c.prevVoltage = getSolvedV(getNode(c.pins[1].x, c.pins[1].y));
      c.v3 = getSolvedV(getNode(c.pins[2].x, c.pins[2].y));
      c.v2 = getSolvedV(getNode(c.pins[3].x, c.pins[3].y));
    }

    const dv = v1 - v2;
    if (c.type === 'resistor' || c.type === 'lamp' || c.type === 'tline') {
      c.current = dv / Math.max(1e-3, c.value || 100);
    } else if (c.type === 'potentiometer') {
      const w = Math.max(0.05, Math.min(0.95, c.wiper ?? 0.5));
      c.current = ((c.v1 ?? 0) - (c.v3 ?? 0)) / (Math.max(10, c.value) * w);
    } else if (c.type === 'current_source') {
      c.current = c.value;
    } else if (c.type === 'transformer') {
      c.current = dv / Math.max(10, c.value || 100);
    } else if (c.type === 'switch') {
      c.current = c.state ? dv * 100.0 : 0;
    } else if (c.type === 'spdt') {
      const vDest = c.state ? (c.v2 ?? 0) : (c.v3 ?? 0);
      c.current = (v1 - vDest) * 100.0;
    } else if (c.type === 'relay') {
      c.current = dv / Math.max(10, c.value || 20);
    } else if (c.type === 'capacitor') {
      const gC = Math.max(1e-12, c.value) / dt;
      c.current = gC * (dv - (c.prevVoltage ?? 0));
      c.prevVoltage = dv;
    } else if (c.type === 'inductor') {
      const gL = dt / Math.max(1e-9, c.value);
      const iNext = (c.prevCurrent ?? 0) + gL * dv;
      c.current = iNext;
      c.prevCurrent = iNext;
    } else if (c.type === 'motor') {
      const Ra = Math.max(0.5, c.value || 4);
      const ke = 0.25;
      const omega = c.motorOmega ?? 0;
      const ia = (dv - ke * omega) / Ra;
      c.current = ia;
      const J = 0.008;
      const damping = 0.04;
      const nextOmega = Math.max(-80, Math.min(80, omega + ((ke * ia - damping * omega) / J) * dt * 20));
      c.motorOmega = nextOmega;
      c.motorAngle = ((c.motorAngle ?? 0) + nextOmega * dt * 25) % (2 * Math.PI);
    } else if (c.type === 'diode' || c.type === 'led' || c.type === 'zener') {
      const vf = c.type === 'led' ? 1.9 : 0.65;
      const vz = c.type === 'zener' ? Math.max(1.5, c.value || 5.1) : 1e6;
      c.prevVoltage = dv;
      if (dv > vf) c.current = (dv - vf) * 0.2;
      else if (dv < -vz) c.current = (dv + vz) * 0.2;
      else c.current = 0;
    } else if (c.type === 'npn' || c.type === 'pnp' || c.type === 'mosfet' || c.type === 'pmos') {
      const vce = (c.v2 ?? 0) - (c.v3 ?? 0);
      const vbe = (c.v1 ?? 0) - (c.v3 ?? 0);
      const cond =
        c.type === 'npn' ? (vbe > 0.6 ? 0.2 : 0) :
        c.type === 'pnp' ? (-vbe > 0.6 ? 0.2 : 0) :
        c.type === 'mosfet' ? (vbe > (c.value || 1.5) ? 0.5 : 0) :
        (-vbe > (c.value || 1.5) ? 0.5 : 0);
      c.current = vce * cond;
    } else if (c.type === 'opamp') {
      const vdiff = (c.v1 ?? 0) - (c.v2 ?? 0);
      c.current = (5000 * vdiff - (c.v3 ?? 0)) / 10.0;
    } else {
      c.current = 0;
    }
  }

  vSources.forEach((vs, idx) => {
    vs.comp.current = -sol[numNodes + idx];
  });

  // Estimate wire currents in O(N) time using pin current index for animated yellow dots
  const pinOutflow = new Map<string, number>();
  const pinNonZeroI = new Map<string, number>();
  for (const c of comps) {
    if (c.type === 'wire' || c.type === 'text') continue;
    const cur = c.current ?? 0;
    const k1 = ptKey(c.x1, c.y1);
    const k2 = ptKey(c.x2, c.y2);
    pinOutflow.set(k1, (pinOutflow.get(k1) ?? 0) + cur);
    pinOutflow.set(k2, (pinOutflow.get(k2) ?? 0) - cur);
    if (Math.abs(cur) > 1e-5) {
      if (!pinNonZeroI.has(k1)) pinNonZeroI.set(k1, cur);
      if (!pinNonZeroI.has(k2)) pinNonZeroI.set(k2, cur);
    }
  }
  for (const w of comps) {
    if (w.type !== 'wire') continue;
    const k1 = ptKey(w.x1, w.y1);
    const k2 = ptKey(w.x2, w.y2);
    const flow = pinOutflow.get(k1) ?? 0;
    if (Math.abs(flow) >= 1e-6) {
      w.current = flow;
    } else {
      w.current = pinNonZeroI.get(k1) ?? pinNonZeroI.get(k2) ?? 0;
    }
  }
}
