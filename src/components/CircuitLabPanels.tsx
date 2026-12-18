import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Award,
  CheckCircle2,
  Cpu,
  Download,
  FileCode2,
  FileText,
  HelpCircle,
  Sigma,
  Sparkles,
  Upload,
  Wrench,
} from 'lucide-react';
import { CircuitComponent } from '../utils/circuitSolver';
import {
  analyzeNodalAndThevenin,
  exportSpiceNetlist,
  generateCircuitLabReport,
  importSpiceNetlist,
  runAcFrequencySweep,
  runDigitalLogicAnalyzer,
} from '../utils/circuitAnalysis';
import { CIRCUIT_QUESTS, CircuitQuest } from '../data/circuitQuests';
import { MathText } from './MathText';

interface AcBodePanelProps {
  comps: CircuitComponent[];
  selectedId: string | null;
  presetName: string;
}

export const AcBodePanel: React.FC<AcBodePanelProps> = ({ comps, selectedId, presetName }) => {
  const [rangeKey, setRangeKey] = useState<'audio' | 'low' | 'rf'>('audio');
  const [fStart, fEnd] =
    rangeKey === 'low' ? [1, 5000] : rangeKey === 'rf' ? [100, 1000000] : [10, 100000];

  const bode = useMemo(
    () => runAcFrequencySweep(comps, selectedId, fStart, fEnd, 88),
    [comps, selectedId, fStart, fEnd]
  );

  const W = 410;
  const H = 165;
  const padL = 42;
  const padR = 14;
  const padT = 16;
  const padB = 26;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const logMin = Math.log10(fStart);
  const logMax = Math.log10(fEnd);
  const xForFreq = (f: number) => padL + ((Math.log10(Math.max(fStart, f)) - logMin) / (logMax - logMin)) * plotW;

  const dbMin = -60;
  const dbMax = Math.max(20, Math.ceil((bode.peakDb + 5) / 10) * 10);
  const yForDb = (db: number) => padT + ((dbMax - Math.max(dbMin, Math.min(dbMax, db))) / (dbMax - dbMin)) * plotH;

  const yForPhase = (deg: number) => padT + ((180 - Math.max(-180, Math.min(180, deg))) / 360) * plotH;

  const magPoints = bode.freqs
    .map((f, i) => `${xForFreq(f).toFixed(1)},${yForDb(bode.magDb[i]).toFixed(1)}`)
    .join(' ');

  const phasePoints = bode.freqs
    .map((f, i) => `${xForFreq(f).toFixed(1)},${yForPhase(bode.phaseDeg[i]).toFixed(1)}`)
    .join(' ');

  const decades: number[] = [];
  for (let p = Math.ceil(logMin); p <= Math.floor(logMax); p++) {
    decades.push(10 ** p);
  }

  const handleExportBode = () => {
    const rows = ['frequency_Hz,magnitude_dB,phase_deg'];
    bode.freqs.forEach((f, i) => {
      rows.push(`${f.toFixed(3)},${bode.magDb[i].toFixed(4)},${bode.phaseDeg[i].toFixed(3)}`);
    });
    const blob = new Blob([rows.join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${presetName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-bode.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="cl-panel-card">
      <div className="cl-panel-head">
        <div className="cl-panel-title-wrap">
          <Activity size={16} className="cl-panel-ico-green" />
          <div>
            <h4>AC Frequency Sweep &amp; Bode Plotter</h4>
            <p className="cl-panel-sub">
              Small-signal complex MNA from <strong>{bode.sourceLabel}</strong> to <strong>{bode.outputLabel}</strong> (click any component to change output probe)
            </p>
          </div>
        </div>
        <div className="cl-panel-controls">
          <select value={rangeKey} onChange={(e) => setRangeKey(e.target.value as 'audio' | 'low' | 'rf')} aria-label="Frequency sweep range">
            <option value="low">1 Hz – 5 kHz</option>
            <option value="audio">10 Hz – 100 kHz</option>
            <option value="rf">100 Hz – 1 MHz</option>
          </select>
          <button type="button" className="cl-mini-btn" onClick={handleExportBode} disabled={bode.freqs.length === 0}>
            <Download size={13} />
            <span>CSV</span>
          </button>
        </div>
      </div>

      {bode.error ? (
        <div className="cl-panel-empty">{bode.error}</div>
      ) : (
        <>
          <div className="cl-bode-badges mono">
            <span>DC Gain: {bode.dcGainDb.toFixed(2)} dB</span>
            <span>Peak: {bode.peakDb.toFixed(2)} dB @ {bode.peakFreqHz >= 1000 ? `${(bode.peakFreqHz / 1000).toFixed(2)} kHz` : `${bode.peakFreqHz.toFixed(1)} Hz`}</span>
            <span className="cl-badge-cutoff">
              −3 dB Cutoff:{' '}
              {bode.cutoff3dbHz
                ? bode.cutoff3dbHz >= 1000
                  ? `${(bode.cutoff3dbHz / 1000).toFixed(2)} kHz`
                  : `${bode.cutoff3dbHz.toFixed(1)} Hz`
                : 'Flat / All-Pass'}
            </span>
          </div>

          <div className="cl-bode-grid">
            <div className="cl-bode-plot">
              <div className="cl-bode-label">Magnitude Response |H(jω)| (dB)</div>
              <svg viewBox={`0 0 ${W} ${H}`} className="cl-bode-svg">
                {decades.map((df) => {
                  const x = xForFreq(df);
                  const lbl = df >= 1e6 ? `${df / 1e6}M` : df >= 1e3 ? `${df / 1e3}k` : `${df}`;
                  return (
                    <g key={df}>
                      <line x1={x} y1={padT} x2={x} y2={H - padB} stroke="#1e293b" strokeWidth={1} />
                      <text x={x} y={H - 8} fill="#94a3b8" fontSize="9.5" textAnchor="middle">{lbl}</text>
                    </g>
                  );
                })}
                {[dbMax, 0, -20, -40, -60].filter((d) => d >= dbMin && d <= dbMax).map((db) => {
                  const y = yForDb(db);
                  return (
                    <g key={db}>
                      <line x1={padL} y1={y} x2={W - padR} y2={y} stroke={db === 0 ? '#334155' : '#1e293b'} strokeWidth={1} />
                      <text x={padL - 5} y={y + 3} fill="#94a3b8" fontSize="9.5" textAnchor="end">{db}</text>
                    </g>
                  );
                })}
                {bode.cutoff3dbHz && (
                  <>
                    <line
                      x1={padL}
                      y1={yForDb(bode.peakDb - 3)}
                      x2={W - padR}
                      y2={yForDb(bode.peakDb - 3)}
                      stroke="#f59e0b"
                      strokeWidth={1}
                      strokeDasharray="4 3"
                    />
                    <line
                      x1={xForFreq(bode.cutoff3dbHz)}
                      y1={padT}
                      x2={xForFreq(bode.cutoff3dbHz)}
                      y2={H - padB}
                      stroke="#f59e0b"
                      strokeWidth={1.3}
                      strokeDasharray="4 3"
                    />
                    <circle
                      cx={xForFreq(bode.cutoff3dbHz)}
                      cy={yForDb(bode.peakDb - 3)}
                      r={4}
                      fill="#f59e0b"
                    />
                  </>
                )}
                <polyline fill="none" stroke="#22c55e" strokeWidth={2.2} points={magPoints} />
              </svg>
            </div>

            <div className="cl-bode-plot">
              <div className="cl-bode-label">Phase Shift ∠H(jω) (degrees)</div>
              <svg viewBox={`0 0 ${W} ${H}`} className="cl-bode-svg">
                {decades.map((df) => {
                  const x = xForFreq(df);
                  const lbl = df >= 1e6 ? `${df / 1e6}M` : df >= 1e3 ? `${df / 1e3}k` : `${df}`;
                  return (
                    <g key={df}>
                      <line x1={x} y1={padT} x2={x} y2={H - padB} stroke="#1e293b" strokeWidth={1} />
                      <text x={x} y={H - 8} fill="#94a3b8" fontSize="9.5" textAnchor="middle">{lbl}</text>
                    </g>
                  );
                })}
                {[180, 90, 0, -90, -180].map((deg) => {
                  const y = yForPhase(deg);
                  return (
                    <g key={deg}>
                      <line x1={padL} y1={y} x2={W - padR} y2={y} stroke={deg === 0 ? '#334155' : '#1e293b'} strokeWidth={1} />
                      <text x={padL - 5} y={y + 3} fill="#94a3b8" fontSize="9.5" textAnchor="end">{deg}°</text>
                    </g>
                  );
                })}
                <polyline fill="none" stroke="#38bdf8" strokeWidth={2.1} points={phasePoints} />
              </svg>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

interface LogicAnalyzerPanelProps {
  comps: CircuitComponent[];
}

export const LogicAnalyzerPanel: React.FC<LogicAnalyzerPanelProps> = ({ comps }) => {
  const analysis = useMemo(() => runDigitalLogicAnalyzer(comps), [comps]);
  const currentInBits = comps
    .filter((c) => c.type === 'logic_input')
    .sort((a, b) => a.y1 - b.y1 || a.x1 - b.x1)
    .map((c) => (c.state ? 1 : 0));

  const renderDigitalStepPath = (bits: number[], w: number, h: number) => {
    if (bits.length === 0) return '';
    const dx = w / Math.max(1, bits.length);
    const yHi = 6;
    const yLo = h - 6;
    const parts: string[] = [];
    bits.forEach((b, idx) => {
      const x0 = idx * dx;
      const x1 = (idx + 1) * dx;
      const y = b ? yHi : yLo;
      if (idx === 0) parts.push(`M ${x0.toFixed(1)} ${y.toFixed(1)}`);
      else parts.push(`L ${x0.toFixed(1)} ${y.toFixed(1)}`);
      parts.push(`L ${x1.toFixed(1)} ${y.toFixed(1)}`);
    });
    return parts.join(' ');
  };

  return (
    <div className="cl-panel-card">
      <div className="cl-panel-head">
        <div className="cl-panel-title-wrap">
          <Cpu size={16} className="cl-panel-ico-cyan" />
          <div>
            <h4>Digital Logic Timing Diagram &amp; Truth-Table Auto-Generator</h4>
            <p className="cl-panel-sub">
              32-cycle logic analyzer synchronized with exhaustive MNA input sweep &amp; Boolean verification.
            </p>
          </div>
        </div>
        {analysis.truthTable?.detectedLaw && (
          <span className="cl-law-pill">
            <Sparkles size={13} />
            <span>{analysis.truthTable.detectedLaw}</span>
          </span>
        )}
      </div>

      {!analysis.hasInputsOrOutputs ? (
        <div className="cl-panel-empty">
          No digital Logic Inputs, Clocks, or Logic Outputs detected. Load a circuit under <strong>Combinational Logic</strong>, <strong>Sequential Logic</strong>, or <strong>Logic Families</strong> (e.g., Half Adder, Full Adder, Exclusive OR, 4-Bit Ripple Counter).
        </div>
      ) : (
        <div className="cl-logic-split">
          <div className="cl-timing-box">
            <div className="cl-bode-label">Synchronized Digital Square-Wave Traces (32 cycles)</div>
            <div className="cl-timing-list">
              {analysis.tracks.map((tr) => (
                <div key={tr.id} className="cl-timing-row">
                  <span className={`cl-track-name mono kind-${tr.kind}`}>{tr.name}</span>
                  <svg viewBox="0 0 360 28" className="cl-timing-svg">
                    <path
                      d={renderDigitalStepPath(tr.bits, 360, 28)}
                      fill="none"
                      stroke={tr.kind === 'clk' ? '#38bdf8' : tr.kind === 'in' ? '#a78bfa' : '#22c55e'}
                      strokeWidth={2}
                    />
                  </svg>
                </div>
              ))}
            </div>
          </div>

          {analysis.truthTable && (
            <div className="cl-tt-box">
              <div className="cl-bode-label">Auto-Generated Live Truth Table</div>
              <div className="cl-tt-scroll">
                <table className="cl-tt-table mono">
                  <thead>
                    <tr>
                      {analysis.truthTable.inputHeaders.map((h) => (
                        <th key={h}>{h}</th>
                      ))}
                      {analysis.truthTable.outputHeaders.map((h) => (
                        <th key={h} className="tt-out-col">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {analysis.truthTable.rows.map((r, rIdx) => {
                      const isCurrent =
                        r.inputs.length === currentInBits.length &&
                        r.inputs.every((v, idx) => v === currentInBits[idx]);
                      return (
                        <tr key={rIdx} className={isCurrent ? 'tt-active-row' : ''}>
                          {r.inputs.map((b, bi) => (
                            <td key={bi}>
                              <span className={`tt-bit ${b ? 'hi' : 'lo'}`}>{b}</span>
                            </td>
                          ))}
                          {r.outputs.map((b, bi) => (
                            <td key={bi} className="tt-out-col">
                              <span className={`tt-bit ${b ? 'hi' : 'lo'}`}>{b}</span>
                            </td>
                          ))}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

interface QuestsPanelProps {
  comps: CircuitComponent[];
  simTime: number;
  activeQuest: CircuitQuest;
  completedIds: string[];
  onSelectQuest: (q: CircuitQuest) => void;
  onMarkCompleted: (id: string) => void;
}

export const QuestsPanel: React.FC<QuestsPanelProps> = ({
  comps,
  simTime,
  activeQuest,
  completedIds,
  onSelectQuest,
  onMarkCompleted,
}) => {
  const [showHint, setShowHint] = useState<boolean>(false);

  const evalRes = useMemo(() => activeQuest.evaluate(comps), [activeQuest, comps, simTime]);

  React.useEffect(() => {
    if (evalRes.passed && !completedIds.includes(activeQuest.id)) {
      onMarkCompleted(activeQuest.id);
    }
  }, [evalRes.passed, activeQuest.id, completedIds, onMarkCompleted]);

  const curIdx = CIRCUIT_QUESTS.findIndex((q) => q.id === activeQuest.id);
  const nextQuest = CIRCUIT_QUESTS[(curIdx + 1) % CIRCUIT_QUESTS.length];

  return (
    <div className="cl-panel-card cl-quest-panel">
      <div className="cl-panel-head">
        <div className="cl-panel-title-wrap">
          <Wrench size={16} className="cl-panel-ico-amber" />
          <div>
            <h4>Fault-Finding &amp; Circuit Tuning Quests ({completedIds.length}/{CIRCUIT_QUESTS.length} Solved)</h4>
            <p className="cl-panel-sub">Select a hands-on engineering challenge; edit components or switches on the canvas above to solve it live.</p>
          </div>
        </div>
        <div className="cl-quest-score mono">
          <Award size={15} />
          <span>{completedIds.length}/{CIRCUIT_QUESTS.length} Solved</span>
        </div>
      </div>

      <div className="cl-quest-pills">
        {CIRCUIT_QUESTS.map((q) => {
          const done = completedIds.includes(q.id);
          const active = q.id === activeQuest.id;
          return (
            <button
              key={q.id}
              type="button"
              className={`cl-qpill ${active ? 'active' : ''} ${done ? 'done' : ''}`}
              onClick={() => {
                setShowHint(false);
                onSelectQuest(q);
              }}
            >
              {done && <CheckCircle2 size={12} />}
              <span>{q.title}</span>
            </button>
          );
        })}
      </div>

      <div className={`cl-quest-stage ${evalRes.passed ? 'passed' : ''}`}>
        <div className="cl-quest-info">
          <div className="cl-quest-badges">
            <span className="qbadge">{activeQuest.kind}</span>
            <span className="qbadge">{activeQuest.difficulty}</span>
          </div>
          <p className="cl-quest-obj">{activeQuest.objective}</p>
          <div className="cl-quest-formula">
            <MathText latex={activeQuest.formulaLatex} />
          </div>
          <div className="cl-quest-actions">
            <button type="button" className="cl-mini-btn" onClick={() => setShowHint((h) => !h)}>
              <HelpCircle size={13} />
              <span>{showHint ? 'Hide Hint' : 'Show Hint'}</span>
            </button>
            <button
              type="button"
              className="cl-mini-btn"
              onClick={() => {
                setShowHint(false);
                onSelectQuest(activeQuest);
              }}
            >
              Reset Fault / Quest
            </button>
            {evalRes.passed && (
              <button
                type="button"
                className="cl-next-quest-btn"
                onClick={() => {
                  setShowHint(false);
                  onSelectQuest(nextQuest);
                }}
              >
                Next Quest: {nextQuest.title} →
              </button>
            )}
          </div>
          {showHint && <div className="cl-quest-hint">{activeQuest.hint}</div>}
        </div>

        <div className="cl-quest-meter">
          <div className="cl-meter-metric mono">{evalRes.metricLabel}</div>
          <div className="cl-meter-bar-bg">
            <div className="cl-meter-bar-fill" style={{ width: `${evalRes.progressPct}%` }} />
          </div>
          <div className={`cl-meter-status ${evalRes.passed ? 'ok' : ''}`}>
            {evalRes.passed ? 'PASSED ✓ — ' : ''}
            {evalRes.statusText}
          </div>
        </div>
      </div>
    </div>
  );
};

interface NodalKclPanelProps {
  comps: CircuitComponent[];
  selectedId: string | null;
}

export const NodalKclPanel: React.FC<NodalKclPanelProps> = ({ comps, selectedId }) => {
  const analysis = useMemo(() => analyzeNodalAndThevenin(comps, selectedId), [comps, selectedId]);

  return (
    <div className="cl-panel-card">
      <div className="cl-panel-head">
        <div className="cl-panel-title-wrap">
          <Sigma size={16} className="cl-panel-ico-violet" />
          <div>
            <h4>Symbolic Nodal KCL Equations &amp; Thevenin Equivalent</h4>
            <p className="cl-panel-sub">
              Click any load resistor on the canvas to derive V_th, R_th &amp; Norton I_N across its terminals.
            </p>
          </div>
        </div>
        <span className="cl-law-pill mono">{analysis.nodeCount} Active Nodes</span>
      </div>

      {analysis.error ? (
        <div className="cl-panel-empty">{analysis.error}</div>
      ) : (
        <div className="cl-kcl-grid">
          <div className="cl-kcl-box">
            <div className="cl-bode-label">Node-by-Node KCL Equations (MNA System)</div>
            <div className="cl-kcl-list">
              {analysis.kclEquations.map((eq) => (
                <div key={eq.nodeId} className="cl-kcl-item">
                  <span className="cl-kcl-badge mono">Node {eq.nodeId}: {eq.voltage.toFixed(3)} V</span>
                  <div className="cl-kcl-math">
                    <MathText latex={eq.kclLatex} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {analysis.thevenin && (
            <div className="cl-kcl-box cl-thevenin-box">
              <div className="cl-bode-label">Thevenin &amp; Norton Equivalent</div>
              <p className="cl-panel-sub">Measured at open terminals of <strong>{analysis.thevenin.targetLabel}</strong>:</p>
              <div className="cl-thev-katex">
                <MathText latex={analysis.thevenin.latex} displayMode />
              </div>
              <div className="wb-metrics-grid mono">
                <div className="wb-metric"><span>V_th</span><strong>{analysis.thevenin.vth.toFixed(3)} V</strong></div>
                <div className="wb-metric"><span>R_th</span><strong>{analysis.thevenin.rth.toFixed(2)} Ω</strong></div>
                <div className="wb-metric"><span>I_Norton</span><strong>{(analysis.thevenin.isc * 1000).toFixed(2)} mA</strong></div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

interface SpiceReportPanelProps {
  comps: CircuitComponent[];
  presetName: string;
  selectedId: string | null;
  completedIds: string[];
  onLoadSpiceComponents: (nextComps: CircuitComponent[], title: string) => void;
}

export const SpiceReportPanel: React.FC<SpiceReportPanelProps> = ({
  comps,
  presetName,
  selectedId,
  completedIds,
  onLoadSpiceComponents,
}) => {
  const generatedSpice = useMemo(() => exportSpiceNetlist(comps, presetName), [comps, presetName]);
  const [spiceText, setSpiceText] = useState<string>(generatedSpice);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    setSpiceText(generatedSpice);
  }, [generatedSpice]);

  const handleDownloadText = (content: string, filename: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const slug = presetName.toLowerCase().replace(/[^a-z0-9]+/g, '-');

  return (
    <div className="cl-panel-card">
      <div className="cl-panel-head">
        <div className="cl-panel-title-wrap">
          <FileCode2 size={16} className="cl-panel-ico-cyan" />
          <div>
            <h4>SPICE (.cir) Netlist &amp; Engineering Lab Report</h4>
            <p className="cl-panel-sub">
              Import standard SPICE netlists directly onto the simulator canvas, or export a full Markdown + LaTeX lab submission.
            </p>
          </div>
        </div>
        <div className="cl-panel-controls">
          <button
            type="button"
            className="cl-mini-btn"
            onClick={() => handleDownloadText(spiceText, `${slug}.cir`, 'text/plain')}
          >
            <Download size={13} />
            <span>Export .cir</span>
          </button>
          <button
            type="button"
            className="cl-next-quest-btn"
            onClick={() => {
              const report = generateCircuitLabReport(comps, presetName, completedIds, selectedId);
              handleDownloadText(report, `${slug}-lab-report.md`, 'text/markdown');
            }}
          >
            <FileText size={13} />
            <span>Download Lab Report (.md)</span>
          </button>
        </div>
      </div>

      <textarea
        className="cl-spice-editor mono"
        rows={8}
        value={spiceText}
        onChange={(e) => setSpiceText(e.target.value)}
        aria-label="SPICE .cir Netlist Editor"
      />
      <div className="cl-spice-footer">
        <button
          type="button"
          className="cl-mini-btn"
          onClick={() => {
            const parsed = importSpiceNetlist(spiceText);
            if (parsed.length <= 1) {
              setStatusMsg('Could not parse valid R/C/L/V/D lines from SPICE netlist.');
              return;
            }
            onLoadSpiceComponents(parsed, 'SPICE Imported Circuit');
            setStatusMsg(`Loaded ${parsed.length - 1} SPICE elements onto canvas.`);
          }}
        >
          <Upload size={13} />
          <span>Load SPICE Netlist onto Canvas</span>
        </button>
        {statusMsg && <span className="cl-spice-status">{statusMsg}</span>}
      </div>
    </div>
  );
};
