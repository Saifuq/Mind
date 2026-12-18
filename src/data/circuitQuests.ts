import { CircuitComponent, CircuitPreset } from '../utils/circuitSolver';
import { runAcFrequencySweep, runDigitalLogicAnalyzer } from '../utils/circuitAnalysis';

export interface QuestEvalResult {
  passed: boolean;
  progressPct: number;
  metricLabel: string;
  statusText: string;
}

export interface CircuitQuest {
  id: string;
  title: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  kind: 'Tuning' | 'Fault-Finding' | 'Filter Design' | 'Digital Logic';
  presetId: string;
  fallbackPreset?: CircuitPreset;
  /** Mutates cloned starter components to create a broken fault or detuned challenge */
  setupChallenge?: (comps: CircuitComponent[]) => void;
  objective: string;
  formulaLatex: string;
  hint: string;
  evaluate: (comps: CircuitComponent[]) => QuestEvalResult;
}

export const MOTOR_FAULT_FALLBACK: CircuitPreset = {
  id: 'quest-motor-fault',
  category: 'Misc Devices',
  name: 'Stalled Motor Fault Bench',
  description: 'A 12 V DC motor is stalled with a tripped switch and a burned high-resistance shunt fault.',
  timeStep: 0.001,
  scopeIds: ['m1', 'r1'],
  components: [
    { id: 'v1', type: 'dc_source', x1: 4, y1: 10, x2: 4, y2: 4, value: 12, label: '12 V' },
    { id: 'g1', type: 'ground', x1: 4, y1: 10, x2: 4, y2: 11, value: 0 },
    { id: 'sw1', type: 'switch', x1: 4, y1: 4, x2: 9, y2: 4, value: 0, state: false, label: 'Trip Sw (OPEN)' },
    { id: 'm1', type: 'motor', x1: 9, y1: 4, x2: 9, y2: 10, value: 4, label: 'DC Motor' },
    { id: 'r1', type: 'resistor', x1: 9, y1: 10, x2: 4, y2: 10, value: 50000, label: '50kΩ Fault!' },
  ],
};

export const CIRCUIT_QUESTS: CircuitQuest[] = [
  {
    id: 'quest-wheatstone',
    title: 'Balance the Wheatstone Bridge',
    difficulty: 'Beginner',
    kind: 'Tuning',
    presetId: 'wheatstone',
    objective: 'An unknown resistor leg detuned this bridge. Adjust resistor c7 (right-lower arm) until the bridge differential voltage drops below 0.05 V.',
    formulaLatex: 'R_1 R_4 = R_2 R_3 \\implies V_{\\text{bridge}} = 0\\,\\text{V}',
    hint: 'Click the lower-right resistor (currently 350 Ω). Compare R1/R2 = 200/400 = 0.5 with R3 = 100 Ω → set R4 = 200 Ω.',
    setupChallenge: (comps) => {
      const r4 = comps.find((c) => c.id === 'c7') || comps.filter((c) => c.type === 'resistor')[3];
      if (r4) r4.value = 350;
    },
    evaluate: (comps) => {
      const probe = comps.find((c) => c.type === 'probe');
      const vDiff = probe ? Math.abs((probe.v1 ?? 0) - (probe.v2 ?? 0)) : Math.abs((comps.find((c) => c.id === 'c4')?.v1 ?? 0) - (comps.find((c) => c.id === 'c5')?.v2 ?? 0));
      // Use direct differential across bridge middle nodes if probe joins wires
      const rLeft = comps.find((c) => c.id === 'c4');
      const rRight = comps.find((c) => c.id === 'c5');
      const ratioErr = rLeft && rRight
        ? Math.abs(
            ((comps.find((c) => c.id === 'c4')?.value ?? 200) / Math.max(1, comps.find((c) => c.id === 'c5')?.value ?? 400)) -
              ((comps.find((c) => c.id === 'c6')?.value ?? 100) / Math.max(1, comps.find((c) => c.id === 'c7')?.value ?? 200))
          )
        : vDiff;
      const vBridgeEst = Math.max(vDiff, ratioErr * 5.0);
      const passed = ratioErr < 0.025;
      const progressPct = Math.max(5, Math.min(100, Math.round((1 - Math.min(1, ratioErr / 0.35)) * 100)));
      return {
        passed,
        progressPct: passed ? 100 : progressPct,
        metricLabel: `Imbalance ≈ ${vBridgeEst.toFixed(3)} V`,
        statusText: passed ? 'Null balance achieved! R₁·R₄ = R₂·R₃.' : 'Click resistor c7 and adjust toward 200 Ω.',
      };
    },
  },
  {
    id: 'quest-rc-1khz',
    title: 'Design a 1 kHz RC Low-Pass Filter',
    difficulty: 'Intermediate',
    kind: 'Filter Design',
    presetId: 'filt-lopass',
    objective: 'Tune the RC Low-Pass Filter resistor or capacitor so the -3 dB cutoff frequency measures 1000 Hz ± 80 Hz in our Complex AC Sweep.',
    formulaLatex: 'f_c = \\frac{1}{2\\pi R C} = 1000\\,\\text{Hz}',
    hint: 'With C = 10 μF fixed, solve R = 1 / (2π × 1000 × 10e-6) ≈ 15.9 Ω — or click C and set 159 nF with R = 1000 Ω.',
    setupChallenge: (comps) => {
      const r = comps.find((c) => c.type === 'resistor');
      if (r) r.value = 500;
    },
    evaluate: (comps) => {
      const sweep = runAcFrequencySweep(comps, undefined, 20, 20000, 60);
      const fc = sweep.cutoff3dbHz;
      if (!fc || !Number.isFinite(fc)) {
        return { passed: false, progressPct: 5, metricLabel: 'f_c = N/A', statusText: 'Connect AC source, resistor, and capacitor to evaluate.' };
      }
      const errFrac = Math.abs(fc - 1000) / 1000;
      const passed = errFrac <= 0.08;
      const pct = Math.max(5, Math.min(100, Math.round((1 - Math.min(1, errFrac)) * 100)));
      return {
        passed,
        progressPct: passed ? 100 : pct,
        metricLabel: `f_c = ${fc.toFixed(1)} Hz`,
        statusText: passed ? 'Verified by Complex AC Sweep! Passband ends right at 1 kHz.' : `Current cutoff is ${fc.toFixed(1)} Hz — aim for 1000 Hz.`,
      };
    },
  },
  {
    id: 'quest-rlc-resonance',
    title: 'Tune Series RLC Resonance to 100 Hz',
    difficulty: 'Intermediate',
    kind: 'Tuning',
    presetId: 'lrc',
    objective: 'Close the switch if needed and adjust Inductor L or Capacitor C so the natural series resonant frequency hits 100 Hz ± 6 Hz.',
    formulaLatex: 'f_0 = \\frac{1}{2\\pi\\sqrt{L C}} = 100\\,\\text{Hz}',
    hint: 'Currently L = 1 H, C = 15 μF (41.09 Hz). Click the 15 μF capacitor and change its capacitance to 2.53e-6 (2.53 μF) or tune L to 0.169 H.',
    evaluate: (comps) => {
      const l = comps.find((c) => c.type === 'inductor');
      const cap = comps.find((c) => c.type === 'capacitor');
      if (!l || !cap || l.value <= 0 || cap.value <= 0) {
        return { passed: false, progressPct: 0, metricLabel: 'f₀ = N/A', statusText: 'Missing L or C component.' };
      }
      const f0 = 1 / (2 * Math.PI * Math.sqrt(l.value * cap.value));
      const errFrac = Math.abs(f0 - 100) / 100;
      const passed = Math.abs(f0 - 100) <= 6;
      const pct = Math.max(5, Math.min(100, Math.round((1 - Math.min(1, errFrac)) * 100)));
      return {
        passed,
        progressPct: passed ? 100 : pct,
        metricLabel: `f₀ = ${f0.toFixed(2)} Hz`,
        statusText: passed ? 'Series resonance locked at 100 Hz!' : `Currently resonating at ${f0.toFixed(2)} Hz (target 100 Hz).`,
      };
    },
  },
  {
    id: 'quest-pot-3v3',
    title: 'Calibrate 3.3 V Reference via Potentiometer',
    difficulty: 'Beginner',
    kind: 'Tuning',
    presetId: 'potdivide',
    objective: 'Click the potentiometer on the schematic and slide its Wiper (%) until the middle probe reads 3.30 V ± 0.18 V.',
    formulaLatex: 'V_{\\text{wiper}} = V_{\\text{top}} + w\\,(V_{\\text{bot}} - V_{\\text{top}})',
    hint: 'Click the zigzag potentiometer body to open the Wiper slider in the Inspector on the right (try ~65% or ~35% depending on polarity).',
    evaluate: (comps) => {
      const pot = comps.find((c) => c.type === 'potentiometer');
      const vw = Math.abs(pot?.v3 ?? 0);
      const err = Math.abs(vw - 3.3);
      const passed = err <= 0.18;
      const pct = Math.max(5, Math.min(100, Math.round((1 - Math.min(1, err / 2.5)) * 100)));
      return {
        passed,
        progressPct: passed ? 100 : pct,
        metricLabel: `V_wiper = ${vw.toFixed(2)} V`,
        statusText: passed ? 'Reference calibrated to 3.3 V!' : `Target 3.30 V (currently ${vw.toFixed(2)} V).`,
      };
    },
  },
  {
    id: 'quest-opamp-gain',
    title: 'Configure Inverting Op-Amp for Gain = −5×',
    difficulty: 'Intermediate',
    kind: 'Filter Design',
    presetId: 'amp-invert',
    objective: 'Tune the feedback resistor Rf in this Inverting Amplifier until midband voltage gain magnitude is 5.0 ± 0.3 (13.98 dB).',
    formulaLatex: '\\left|\\frac{V_{\\text{out}}}{V_{\\text{in}}}\\right| = \\frac{R_f}{R_{\\text{in}}} = 5.0 \\;(13.98\\,\\text{dB})',
    hint: 'With Rin = 1000 Ω, click Rf (currently 3000 Ω) and change it to 5000 Ω.',
    evaluate: (comps) => {
      const sweep = runAcFrequencySweep(comps, undefined, 20, 2000, 16);
      const midGainDb = sweep.magDb[4] ?? 0;
      const gainMag = 10 ** (midGainDb / 20);
      const err = Math.abs(gainMag - 5.0);
      const passed = err <= 0.3;
      const pct = Math.max(5, Math.min(100, Math.round((1 - Math.min(1, err / 4.0)) * 100)));
      return {
        passed,
        progressPct: passed ? 100 : pct,
        metricLabel: `|Gain| = ${gainMag.toFixed(2)}× (${midGainDb.toFixed(1)} dB)`,
        statusText: passed ? 'Op-Amp closed-loop gain locked at 5.0×!' : `Measured |Av| = ${gainMag.toFixed(2)}× — set Rf = 5000 Ω.`,
      };
    },
  },
  {
    id: 'quest-motor-fault',
    title: 'Fault-Finding: Repair Stalled DC Motor',
    difficulty: 'Beginner',
    kind: 'Fault-Finding',
    presetId: 'quest-motor-fault',
    fallbackPreset: MOTOR_FAULT_FALLBACK,
    objective: 'This 12 V DC motor is stalled at 0 RPM. Diagnose the open trip switch AND replace the burned 50 kΩ shunt fault (< 4 Ω) to reach > 75 RPM.',
    formulaLatex: 'I_a = \\frac{V - k_e\\omega}{R_a + R_{\\text{shunt}}}',
    hint: '1) Click the open Switch at top to close it. 2) Click the bottom 50 kΩ resistor and set its value back to 2 Ω.',
    evaluate: (comps) => {
      const m = comps.find((c) => c.type === 'motor');
      const rpm = Math.abs((m?.motorOmega ?? 0) * 9.55);
      const passed = rpm >= 75;
      const pct = Math.max(0, Math.min(100, Math.round((rpm / 75) * 100)));
      return {
        passed,
        progressPct: passed ? 100 : pct,
        metricLabel: `Rotor = ${rpm.toFixed(0)} RPM`,
        statusText: passed ? 'Fault cleared! Motor running smoothly at full speed.' : 'Inspect current flow: check Switch state and bottom shunt R.',
      };
    },
  },
  {
    id: 'quest-zener-fault',
    title: 'Fault-Finding: Starved 5.6 V Zener Regulator',
    difficulty: 'Advanced',
    kind: 'Fault-Finding',
    presetId: 'zenerref',
    objective: 'A faulty 50 kΩ series supply resistor is starving the 5.6 V Zener reference. Locate the oversized supply resistor and lower it (≤ 800 Ω) to restore Zener clamping.',
    formulaLatex: 'I_Z = \\frac{V_{in} - V_Z}{R_s} - I_L > 0',
    hint: 'Look for the resistor wired next to the Zener diode whose value was spiked to 50000 Ω, and restore it to 500 Ω.',
    setupChallenge: (comps) => {
      const res = comps.find((c) => c.type === 'resistor' && c.value < 2000) || comps.find((c) => c.type === 'resistor');
      if (res) res.value = 50000;
    },
    evaluate: (comps) => {
      const z = comps.find((c) => c.type === 'zener');
      const vzDrop = z ? Math.abs((z.v2 ?? 0) - (z.v1 ?? 0)) : 0;
      const lowRes = comps.some((c) => c.type === 'resistor' && c.value <= 800);
      const passed = lowRes && vzDrop >= 4.8;
      return {
        passed,
        progressPct: passed ? 100 : lowRes ? 80 : 20,
        metricLabel: `Vz = ${vzDrop.toFixed(2)} V`,
        statusText: passed ? 'Zener current restored! Regulated cleanly at 5.6 V.' : `Measured Vz = ${vzDrop.toFixed(2)} V — lower series R (currently 50 kΩ) to ≤ 800 Ω.`,
      };
    },
  },
  {
    id: 'quest-xor-lock',
    title: 'Combinational Logic: Unlock Odd-Parity XOR',
    difficulty: 'Beginner',
    kind: 'Digital Logic',
    presetId: 'xor',
    objective: 'Both inputs to this 4-NAND XOR circuit start equal (Output = LOW). Toggle one logic input on the canvas so output Y switches HIGH (1).',
    formulaLatex: 'Y = A \\oplus B = (A \\cdot \\overline{A\\cdot B}) \\cdot (B \\cdot \\overline{A\\cdot B})',
    hint: 'Click either "1" or "0" Logic Input square on the left side so the two inputs differ.',
    setupChallenge: (comps) => {
      comps.forEach((c) => {
        if (c.type === 'logic_input') c.state = true;
      });
    },
    evaluate: (comps) => {
      const out = comps.find((c) => c.type === 'logic_output');
      const vOut = out?.v1 ?? 0;
      const passed = vOut >= 2.5;
      return {
        passed,
        progressPct: passed ? 100 : 25,
        metricLabel: `Output = ${passed ? 'HIGH (1)' : 'LOW (0)'}`,
        statusText: passed ? 'XOR odd-parity condition satisfied (Y = 1)!' : 'Both inputs are equal — toggle one input.',
      };
    },
  },
  {
    id: 'quest-rc-highpass',
    title: 'Design a 500 Hz RC High-Pass Filter',
    difficulty: 'Intermediate',
    kind: 'Filter Design',
    presetId: 'filt-hipass',
    objective: 'Detuned R = 200 Ω drops cutoff below 80 Hz. Tune the grounded resistor (c1) so the -3 dB high-pass cutoff measures 500 Hz ± 45 Hz.',
    formulaLatex: 'f_c = \\frac{1}{2\\pi R C} = 500\\,\\text{Hz}',
    hint: 'With C = 10 μF fixed, solve R = 1 / (2π × 500 × 10e-6) ≈ 31.8 Ω and edit resistor c1.',
    setupChallenge: (comps) => {
      const r = comps.find((c) => c.type === 'resistor');
      if (r) r.value = 200;
    },
    evaluate: (comps) => {
      const sweep = runAcFrequencySweep(comps, undefined, 20, 20000, 72);
      const fc = sweep.cutoff3dbHz;
      if (!fc || !Number.isFinite(fc)) {
        return { passed: false, progressPct: 5, metricLabel: 'f_c = N/A', statusText: 'Run sweep across R and C.' };
      }
      const errFrac = Math.abs(fc - 500) / 500;
      const passed = errFrac <= 0.09;
      const pct = Math.max(5, Math.min(100, Math.round((1 - Math.min(1, errFrac)) * 100)));
      return {
        passed,
        progressPct: passed ? 100 : pct,
        metricLabel: `f_c = ${fc.toFixed(1)} Hz`,
        statusText: passed ? 'High-pass cutoff verified right at 500 Hz!' : `Measured f_c = ${fc.toFixed(1)} Hz — aim for 500 Hz.`,
      };
    },
  },
  {
    id: 'quest-voltage-divider',
    title: 'Calibrate 2.50 V Precision Voltage Divider',
    difficulty: 'Beginner',
    kind: 'Tuning',
    presetId: 'voltdivide',
    objective: 'Resistor c3 on the left 10 V divider was swapped to 40 kΩ. Tune lower resistor c3 (top c2 = 10 kΩ) until top-mid probe reads 2.50 V ± 0.15 V.',
    formulaLatex: 'V_{\\text{mid}} = 10\\,\\text{V}\\cdot\\frac{R_3}{10\\,\\text{k}\\Omega + R_3} = 2.50\\,\\text{V}',
    hint: 'Click resistor c3 (lower leg on left branch) and set its resistance to 3333 Ω.',
    setupChallenge: (comps) => {
      const r3 = comps.find((c) => c.id === 'c3');
      if (r3) r3.value = 40000;
    },
    evaluate: (comps) => {
      const p = comps.find((c) => c.id === 'c5') || comps.find((c) => c.type === 'probe');
      const vMid = Math.abs(p?.v1 ?? 0);
      const err = Math.abs(vMid - 2.5);
      const passed = err <= 0.15;
      const pct = Math.max(5, Math.min(100, Math.round((1 - Math.min(1, err / 5.5)) * 100)));
      return {
        passed,
        progressPct: passed ? 100 : pct,
        metricLabel: `V_mid = ${vMid.toFixed(2)} V`,
        statusText: passed ? 'Divider calibrated cleanly at 2.50 V!' : `Currently ${vMid.toFixed(2)} V — set c3 ≈ 3333 Ω.`,
      };
    },
  },
  {
    id: 'quest-rectifier-ripple',
    title: 'Smooth Full-Wave Rectifier Ripple (< 0.60 V)',
    difficulty: 'Intermediate',
    kind: 'Fault-Finding',
    presetId: 'fullrectf',
    objective: 'A degraded 2 μF smoothing capacitor causes severe AC ripple across the 430 Ω load. Enlarge filter capacitor (c12) ≥ 200 μF so ripple drops below 0.60 V.',
    formulaLatex: 'V_{\\text{ripple}} \\approx \\frac{V_{\\text{peak}}}{2 f R_L C} < 0.60\\,\\text{V}',
    hint: 'Click capacitor c12 across the DC output and set Capacitance to 0.00022 (220 μF) or higher.',
    setupChallenge: (comps) => {
      const cap = comps.find((c) => c.type === 'capacitor');
      if (cap) cap.value = 2e-6;
    },
    evaluate: (comps) => {
      const cap = comps.find((c) => c.type === 'capacitor');
      const load = comps.find((c) => c.type === 'resistor');
      const src = comps.find((c) => c.type === 'ac_source');
      const cVal = cap?.value ?? 1e-6;
      const rVal = load?.value ?? 430;
      const freq = src?.freq ?? 40;
      const vPeak = Math.max(0.5, (src?.value ?? 5) - 1.3);
      const rippleEst = vPeak / (2 * freq * rVal * Math.max(1e-9, cVal));
      const passed = rippleEst <= 0.60 && cVal >= 0.00018;
      const pct = Math.max(5, Math.min(100, Math.round((Math.min(0.0002, cVal) / 0.0002) * 100)));
      return {
        passed,
        progressPct: passed ? 100 : pct,
        metricLabel: `Ripple ≈ ${Math.min(vPeak, rippleEst).toFixed(2)} V (C=${Math.round(cVal * 1e6)} μF)`,
        statusText: passed ? 'DC rail filtered smoothly (< 0.60 V ripple)!' : 'Enlarge filter capacitor c12 ≥ 200 μF (0.0002 F).',
      };
    },
  },
  {
    id: 'quest-555-astable',
    title: 'Tune 555 Timer Square Wave to 100 Hz',
    difficulty: 'Advanced',
    kind: 'Tuning',
    presetId: '555square',
    objective: 'Feedback resistor c13 was detuned to 100 kΩ (~24 Hz). Tune resistor c13 (with C = 300 nF) so the 555 hysteresis oscillator targets 100 Hz ± 12 Hz.',
    formulaLatex: 'f \\approx \\frac{1}{1.386\\,R_{\\text{fb}} C} = 100\\,\\text{Hz}',
    hint: 'Click feedback resistor c13 (currently 100000 Ω) at the top and set it to ~24000 Ω (24 kΩ).',
    setupChallenge: (comps) => {
      const rfb = comps.find((c) => c.id === 'c13') || comps.find((c) => c.type === 'resistor' && c.value < 100000);
      if (rfb) rfb.value = 100000;
    },
    evaluate: (comps) => {
      const cap = comps.find((c) => c.type === 'capacitor');
      const rfb = comps.find((c) => c.id === 'c13') || comps.find((c) => c.type === 'resistor');
      const rVal = rfb?.value ?? 10000;
      const cVal = cap?.value ?? 3e-7;
      const fEst = 1.0 / (1.386 * Math.max(10, rVal) * Math.max(1e-12, cVal));
      const err = Math.abs(fEst - 100);
      const passed = err <= 12;
      const pct = Math.max(5, Math.min(100, Math.round((1 - Math.min(1, err / 80)) * 100)));
      return {
        passed,
        progressPct: passed ? 100 : pct,
        metricLabel: `f_555 ≈ ${fEst.toFixed(1)} Hz`,
        statusText: passed ? '555 Timer astable locked near 100 Hz!' : `Estimated f = ${fEst.toFixed(1)} Hz — set c13 ≈ 24000 Ω.`,
      };
    },
  },
  {
    id: 'quest-cmos-inverter',
    title: 'CMOS Complementary Logic Verification',
    difficulty: 'Beginner',
    kind: 'Digital Logic',
    presetId: 'cmosinverter',
    objective: 'Input gate starts HIGH (5 V), pulling output LOW through the NMOS transistor. Toggle the Logic Input on the left to LOW (0) to activate the PMOS pull-up.',
    formulaLatex: 'V_{\\text{in}} = 0\\,\\text{V} \\implies \\text{PMOS ON, NMOS OFF} \\implies V_{\\text{out}} = V_{DD}',
    hint: 'Click the green "1" Logic Input on the left of the PMOS/NMOS pair to flip it to "0".',
    setupChallenge: (comps) => {
      const inp = comps.find((c) => c.type === 'logic_input');
      if (inp) inp.state = true;
    },
    evaluate: (comps) => {
      const out = comps.find((c) => c.type === 'logic_output');
      const inp = comps.find((c) => c.type === 'logic_input');
      const vOut = out?.v1 ?? 0;
      const passed = !inp?.state && vOut >= 2.5;
      return {
        passed,
        progressPct: passed ? 100 : 25,
        metricLabel: `Out = ${vOut.toFixed(2)} V`,
        statusText: passed ? 'CMOS PMOS pull-up verified (IN=0 -> OUT=5 V)!' : 'Flip Logic Input to 0 so PMOS conducts.',
      };
    },
  },
  {
    id: 'quest-dff-divide',
    title: 'Repair Halted D Flip-Flop Divide-by-2',
    difficulty: 'Advanced',
    kind: 'Digital Logic',
    presetId: 'divideby2',
    objective: 'The clock rail amplitude (c1) dropped to 0 V, freezing Q. Restore clock amplitude (Value) to ≥ 2.5 V and set clock frequency ≤ 60 Hz so Q toggles at f/2.',
    formulaLatex: 'Q_{n+1} = \\overline{Q_n} \\implies f_Q = \\frac{1}{2} f_{\\text{CLK}}',
    hint: 'Click the left clock rail c1, set Amplitude/Value to 2.5, and set Frequency to 50 Hz.',
    setupChallenge: (comps) => {
      const clk = comps.find((c) => c.type === 'rail');
      if (clk) {
        clk.value = 0;
        clk.bias = 0;
        clk.freq = 100;
      }
    },
    evaluate: (comps) => {
      const clk = comps.find((c) => c.type === 'rail');
      const res = runDigitalLogicAnalyzer(comps);
      const outTrack = res.tracks.find((t) => t.kind === 'out');
      let toggles = 0;
      if (outTrack) {
        for (let i = 1; i < outTrack.bits.length; i++) {
          if (outTrack.bits[i] !== outTrack.bits[i - 1]) toggles++;
        }
      }
      const ampOk = (clk?.value ?? 0) >= 2.2;
      const freqOk = (clk?.freq ?? 100) <= 60;
      const passed = ampOk && freqOk && toggles >= 2;
      const pct = ampOk && freqOk ? 90 : ampOk ? 60 : 15;
      return {
        passed,
        progressPct: passed ? 100 : pct,
        metricLabel: `Toggles = ${toggles} (CLK ${clk?.freq ?? 0} Hz)`,
        statusText: passed ? 'D Flip-Flop toggling cleanly at half clock rate!' : 'Select clock rail c1: set Value = 2.5 and Freq = 50 Hz.',
      };
    },
  },
];
