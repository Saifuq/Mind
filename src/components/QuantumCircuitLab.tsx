import React, { useMemo, useState } from 'react';
import { MathText } from './MathText';
import { PlotlyChart } from './PlotlyChart';
import { Pod } from '../types';
import { GateOp, GateType, QUANTUM_PRESETS, runQuantumCircuit } from '../utils/quantumCircuit';

interface QuantumCircuitLabProps {
  darkMode: boolean;
}

const GATE_PALETTE: { gate: GateType; label: string; color: string; hint: string }[] = [
  { gate: 'H', label: 'H', color: '#2563eb', hint: 'Hadamard (Superposition)' },
  { gate: 'X', label: 'X', color: '#dc2626', hint: 'Pauli-X (Bit Flip)' },
  { gate: 'Y', label: 'Y', color: '#d97706', hint: 'Pauli-Y' },
  { gate: 'Z', label: 'Z', color: '#7c3aed', hint: 'Pauli-Z (Phase Flip)' },
  { gate: 'S', label: 'S', color: '#0891b2', hint: 'π/2 Phase Gate' },
  { gate: 'T', label: 'T', color: '#059669', hint: 'π/4 Magic Gate' },
  { gate: 'CNOT', label: 'CX', color: '#db2777', hint: 'Controlled-NOT (Entangle)' },
  { gate: 'SWAP', label: 'SW', color: '#4f46e5', hint: '2-Qubit SWAP' },
  { gate: 'CCX', label: 'CCX', color: '#b45309', hint: 'Toffoli (3+ Qubits)' },
  { gate: 'I', label: 'Eraser', color: '#64748b', hint: 'Remove gate from slot' },
];

export const QuantumCircuitLab: React.FC<QuantumCircuitLabProps> = ({ darkMode }) => {
  const [numQubits, setNumQubits] = useState(3);
  const [numSteps, setNumSteps] = useState(8);
  const [selectedGate, setSelectedGate] = useState<GateType>('H');
  const [controlQubit, setControlQubit] = useState(0);
  const [controlQubit2, setControlQubit2] = useState(1);
  const [ops, setOps] = useState<GateOp[]>(QUANTUM_PRESETS[1].ops);
  const [activePresetName, setActivePresetName] = useState(QUANTUM_PRESETS[1].name);

  const loadPreset = (presetId: string) => {
    const found = QUANTUM_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setNumQubits(found.numQubits);
    setNumSteps(Math.max(8, found.steps));
    setOps([...found.ops]);
    setActivePresetName(found.name);
    if (controlQubit >= found.numQubits) setControlQubit(0);
    if (controlQubit2 >= found.numQubits) setControlQubit2(Math.min(1, found.numQubits - 1));
  };

  const handleQubitCount = (n: number) => {
    setNumQubits(n);
    setOps((prev) => prev.filter((o) => o.target < n && (o.control === undefined || o.control < n) && (o.control2 === undefined || o.control2 < n)));
    if (controlQubit >= n) setControlQubit(0);
    if (controlQubit2 >= n) setControlQubit2(Math.min(1, n - 1));
    setActivePresetName('Custom Circuit');
  };

  const handleCellClick = (qubit: number, step: number) => {
    setActivePresetName('Custom Circuit');
    setOps((prev) => {
      const filtered = prev.filter((o) => !(o.step === step && o.target === qubit));
      if (selectedGate === 'I') return filtered;
      const newOp: GateOp = { step, gate: selectedGate, target: qubit };
      if (selectedGate === 'CNOT' || selectedGate === 'SWAP') {
        const ctrl = controlQubit === qubit ? (qubit === 0 ? 1 : 0) : controlQubit;
        newOp.control = ctrl;
      } else if (selectedGate === 'CCX') {
        const others = Array.from({ length: numQubits }, (_, k) => k).filter((k) => k !== qubit);
        if (others.length < 2) return prev;
        const c1 = others.includes(controlQubit) ? controlQubit : others[0];
        const c2 = others.includes(controlQubit2) && controlQubit2 !== c1 ? controlQubit2 : others.find((k) => k !== c1) ?? others[1];
        newOp.control = c1;
        newOp.control2 = c2;
      }
      return [...filtered, newOp];
    });
  };

  const sim = useMemo(() => runQuantumCircuit(numQubits, ops), [numQubits, ops]);

  const densityPod: Pod = useMemo(
    () => ({
      id: 'qcircuit-density',
      title: 'Density Matrix |ρ_ij| Magnitude',
      type: 'plotly',
      plot_kind: '2d',
      data: [
        {
          type: 'heatmap',
          z: sim.densityMag,
          x: sim.basis.map((b) => `|${b.ket}⟩`),
          y: sim.basis.map((b) => `⟨${b.ket}|`),
          colorscale: darkMode ? 'Electric' : 'YlGnBu',
          zmin: 0,
          zmax: 1,
        },
      ],
      layout: {
        height: 300,
        margin: { l: 55, r: 20, t: 24, b: 48 },
        xaxis: { title: 'Ket' },
        yaxis: { title: 'Bra', autorange: 'reversed' },
      },
    }),
    [darkMode, sim],
  );

  const phaseToColor = (rad: number): string => {
    const hue = ((rad * 180) / Math.PI + 360) % 360;
    return `hsl(${Math.round(hue)}, 80%, ${darkMode ? 60 : 48}%)`;
  };

  return (
    <section className="topic-page" style={{ animation: 'fadeIn 0.25s ease' }}>
      <div className="topic-hero-banner" style={{ borderLeft: '4px solid #8b5cf6' }}>
        <div>
          <span className="topic-category-label" style={{ color: '#8b5cf6' }}>
            Quantum Information &amp; Hilbert Space Composer
          </span>
          <h1 className="topic-title-main">Multi-Qubit Entanglement Circuit Lab</h1>
          <p className="topic-subtitle-text">
            Compose 2- to 4-qubit gate networks with Hadamard, Pauli, Phase, CNOT, SWAP &amp; Toffoli gates. Inspect the live 2^n statevector, phase wheel, Density Matrix ρ, and Von Neumann entanglement entropy.
          </p>
        </div>
        <div className="topic-header-actions" style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {QUANTUM_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`filter-pill ${activePresetName === p.name ? 'active' : ''}`}
              onClick={() => loadPreset(p.id)}
            >
              {p.name}
            </button>
          ))}
        </div>
      </div>

      <div className="pod-card" style={{ padding: '16px', marginBottom: '16px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '12px' }}>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '0.85rem', fontWeight: 700 }}>Qubits:</span>
            {[2, 3, 4].map((n) => (
              <button
                key={n}
                type="button"
                className={`filter-pill ${numQubits === n ? 'active' : ''}`}
                onClick={() => handleQubitCount(n)}
              >
                {n}Q (2^{n}={1 << n})
              </button>
            ))}
            <button
              type="button"
              className="btn-secondary-sm"
              onClick={() => {
                setOps([]);
                setActivePresetName('Blank Circuit');
              }}
            >
              Reset |0…0⟩
            </button>
          </div>

          <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
            {(selectedGate === 'CNOT' || selectedGate === 'SWAP' || selectedGate === 'CCX') && (
              <>
                <label style={{ fontSize: '0.82rem' }}>
                  Control 1:{' '}
                  <select value={controlQubit} onChange={(e) => setControlQubit(Number(e.target.value))}>
                    {Array.from({ length: numQubits }, (_, q) => (
                      <option key={q} value={q}>q{q}</option>
                    ))}
                  </select>
                </label>
                {selectedGate === 'CCX' && (
                  <label style={{ fontSize: '0.82rem' }}>
                    Control 2:{' '}
                    <select value={controlQubit2} onChange={(e) => setControlQubit2(Number(e.target.value))}>
                      {Array.from({ length: numQubits }, (_, q) => (
                        <option key={q} value={q}>q{q}</option>
                      ))}
                    </select>
                  </label>
                )}
              </>
            )}
          </div>
        </div>

        {/* Gate Palette */}
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '14px' }}>
          {GATE_PALETTE.filter((g) => !(g.gate === 'CCX' && numQubits < 3)).map((g) => (
            <button
              key={g.gate}
              type="button"
              title={g.hint}
              onClick={() => setSelectedGate(g.gate)}
              style={{
                padding: '6px 11px',
                borderRadius: '8px',
                border: selectedGate === g.gate ? `2px solid ${g.color}` : '1px solid var(--border)',
                background: selectedGate === g.gate ? g.color : 'var(--bg-elevated)',
                color: selectedGate === g.gate ? '#fff' : 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.82rem',
                cursor: 'pointer',
              }}
            >
              {g.label}
            </button>
          ))}
        </div>

        {/* Interactive Wire Grid */}
        <div style={{ overflowX: 'auto' }}>
          <div style={{ minWidth: '580px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {Array.from({ length: numQubits }, (_, q) => (
              <div
                key={q}
                style={{
                  display: 'grid',
                  gridTemplateColumns: `72px repeat(${Math.max(numSteps, 11)}, minmax(42px, 1fr))`,
                  alignItems: 'center',
                  gap: '4px',
                  position: 'relative',
                }}
              >
                <div style={{ fontFamily: 'monospace', fontWeight: 700, fontSize: '0.86rem' }}>
                  q{q} |0⟩
                </div>
                {Array.from({ length: Math.max(numSteps, 11) }, (__, step) => {
                  const gateOnTarget = ops.find((o) => o.step === step && o.target === q);
                  const gateAsCtrl = ops.find(
                    (o) => o.step === step && (o.control === q || o.control2 === q) && o.target !== q,
                  );
                  const pal = gateOnTarget ? GATE_PALETTE.find((p) => p.gate === gateOnTarget.gate) : null;
                  return (
                    <button
                      key={step}
                      type="button"
                      onClick={() => handleCellClick(q, step)}
                      title={`Click slot (q${q}, t=${step}) to place ${selectedGate}`}
                      style={{
                        height: '38px',
                        borderRadius: '8px',
                        border: gateOnTarget
                          ? 'none'
                          : '1px dashed var(--border)',
                        background: gateOnTarget
                          ? pal?.color ?? '#6366f1'
                          : gateAsCtrl
                            ? 'rgba(139, 92, 246, 0.16)'
                            : 'transparent',
                        color: gateOnTarget ? '#fff' : 'var(--text-primary)',
                        fontWeight: 700,
                        fontSize: '0.8rem',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      {gateOnTarget ? (
                        gateOnTarget.gate === 'CNOT'
                          ? `⊕ (q${gateOnTarget.control})`
                          : gateOnTarget.gate === 'SWAP'
                            ? `×(q${gateOnTarget.control})`
                            : gateOnTarget.gate === 'CCX'
                              ? 'CCX'
                              : gateOnTarget.gate
                      ) : gateAsCtrl ? (
                        gateAsCtrl.gate === 'SWAP' ? '×' : '●'
                      ) : (
                        '—'
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Statevector Dirac Output & Entropy KPIs */}
      <div className="pod-card" style={{ padding: '14px 18px', marginBottom: '16px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
          <div>
            <span style={{ fontSize: '0.78rem', fontWeight: 700, textTransform: 'uppercase', color: '#8b5cf6' }}>
              Quantum Statevector |ψ⟩ ({sim.gateCount} gates)
            </span>
            <div style={{ marginTop: '4px' }}>
              <MathText latex={`|\\psi\\rangle = ${sim.diracString || '|0\\rangle'}`} />
            </div>
          </div>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            {sim.qubitEntropies.map((s, q) => (
              <div key={q} className="kpi-chip" style={{ minWidth: '104px' }}>
                <span>S(ρ_q{q})</span>
                <strong style={{ color: s > 0.2 ? '#8b5cf6' : undefined }}>{s.toFixed(3)} ebits</strong>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Basis Probabilities + Density Matrix */}
      <div className="frontier-two-col">
        <div className="pod-card" style={{ padding: '16px' }}>
          <h3 style={{ marginTop: 0, marginBottom: '10px', fontSize: '0.98rem' }}>
            Basis State Probabilities &amp; Phase Angles
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
            {sim.basis.map((b) => (
              <div key={b.index} style={{ display: 'grid', gridTemplateColumns: '64px 1fr 110px', alignItems: 'center', gap: '8px', fontSize: '0.82rem' }}>
                <code style={{ fontWeight: 700 }}>|{b.ket}⟩</code>
                <div style={{ height: '14px', borderRadius: '7px', background: darkMode ? '#1e293b' : '#e2e8f0', overflow: 'hidden' }}>
                  <div
                    style={{
                      width: `${Math.round(b.prob * 1000) / 10}%`,
                      height: '100%',
                      background: phaseToColor(b.phaseRad),
                      transition: 'width 0.18s ease',
                    }}
                  />
                </div>
                <span style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums', color: 'var(--text-secondary)' }}>
                  {(b.prob * 100).toFixed(1)}% ({b.phaseDeg}°)
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="pod-card" style={{ padding: '16px' }}>
          <h3 style={{ marginTop: 0, marginBottom: '6px', fontSize: '0.98rem' }}>
            Density Matrix ρ = |ψ⟩⟨ψ| (Coherences &amp; Populations)
          </h3>
          <PlotlyChart pod={densityPod} darkMode={darkMode} />
        </div>
      </div>
    </section>
  );
};
