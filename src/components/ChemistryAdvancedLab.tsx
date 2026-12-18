import React, { useEffect, useMemo, useRef, useState } from 'react';
import { PlotlyChart } from './PlotlyChart';
import { Pod } from '../types';
import {
  AcidPresetKind,
  computeTitrationCurve,
  indicatorColorForPh,
  IndicatorKind,
  MOLECULES_3D,
  solveExactPhAtVolume,
} from '../data/molecules3d';

interface ChemistryAdvancedLabProps {
  darkMode: boolean;
}

export const ChemistryAdvancedLab: React.FC<ChemistryAdvancedLabProps> = ({ darkMode }) => {
  // 3D VSEPR Viewer state
  const [molId, setMolId] = useState('ch4');
  const [rotY, setRotY] = useState(0.55);
  const [rotX, setRotX] = useState(0.32);
  const [autoSpin, setAutoSpin] = useState(true);
  const molCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragPtrRef = useRef<{ x: number; y: number } | null>(null);

  // Titration Equilibrium Lab state
  const [acidKind, setAcidKind] = useState<AcidPresetKind>('acetic');
  const [acidConc, setAcidConc] = useState(0.1);
  const [acidVol, setAcidVol] = useState(25);
  const [baseConc, setBaseConc] = useState(0.1);
  const [addedBaseMl, setAddedBaseMl] = useState(12.5);
  const [indicator, setIndicator] = useState<IndicatorKind>('phenolphthalein');

  const activeMol = useMemo(() => MOLECULES_3D.find((m) => m.id === molId) ?? MOLECULES_3D[0], [molId]);

  useEffect(() => {
    if (!autoSpin) return;
    let raf = 0;
    const spin = () => {
      setRotY((r) => r + 0.011);
      raf = requestAnimationFrame(spin);
    };
    raf = requestAnimationFrame(spin);
    return () => cancelAnimationFrame(raf);
  }, [autoSpin]);

  // Render rotatable 3D shaded sphere-and-cylinder VSEPR scene
  useEffect(() => {
    const canvas = molCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = darkMode ? '#090d16' : '#f8fafc';
    ctx.fillRect(0, 0, W, H);

    const cosY = Math.cos(rotY);
    const sinY = Math.sin(rotY);
    const cosX = Math.cos(rotX);
    const sinX = Math.sin(rotX);

    const project = (x0: number, y0: number, z0: number) => {
      // Rotate around Y then X
      const x1 = x0 * cosY + z0 * sinY;
      const z1 = -x0 * sinY + z0 * cosY;
      const y2 = y0 * cosX - z1 * sinX;
      const z2 = y0 * sinX + z1 * cosX;
      const dist = 5.4;
      const persp = dist / Math.max(1.2, dist - z2);
      const scale = 72 * persp;
      return {
        sx: W * 0.5 + x1 * scale,
        sy: H * 0.5 - y2 * scale,
        z: z2,
        scale,
      };
    };

    const projAtoms = activeMol.atoms.map((a, idx) => ({
      ...a,
      idx,
      p: project(a.x, a.y, a.z),
    }));

    // Painter's algorithm draw order by average depth (bonds + atoms)
    const drawList: { z: number; draw: () => void }[] = [];

    for (const b of activeMol.bonds) {
      const a1 = projAtoms[b.a];
      const a2 = projAtoms[b.b];
      const avgZ = (a1.p.z + a2.p.z) * 0.5;
      drawList.push({
        z: avgZ - 0.05,
        draw: () => {
          const dx = a2.p.sx - a1.p.sx;
          const dy = a2.p.sy - a1.p.sy;
          const len = Math.hypot(dx, dy) + 1e-4;
          const nx = -dy / len;
          const ny = dx / len;
          const offsets = b.order === 2 ? [-3.5, 3.5] : [0];
          ctx.strokeStyle = darkMode ? '#94a3b8' : '#64748b';
          ctx.lineWidth = b.order === 2 ? 4 : 6.5;
          ctx.lineCap = 'round';
          for (const off of offsets) {
            ctx.beginPath();
            ctx.moveTo(a1.p.sx + nx * off, a1.p.sy + ny * off);
            ctx.lineTo(a2.p.sx + nx * off, a2.p.sy + ny * off);
            ctx.stroke();
          }
        },
      });
    }

    for (const a of projAtoms) {
      drawList.push({
        z: a.p.z,
        draw: () => {
          const r = a.radius * a.p.scale * 0.85;
          const grad = ctx.createRadialGradient(a.p.sx - r * 0.3, a.p.sy - r * 0.3, r * 0.12, a.p.sx, a.p.sy, r);
          grad.addColorStop(0, '#ffffff');
          grad.addColorStop(0.32, a.color);
          grad.addColorStop(1, '#0f172a');
          ctx.beginPath();
          ctx.arc(a.p.sx, a.p.sy, r, 0, Math.PI * 2);
          ctx.fillStyle = grad;
          ctx.fill();
          ctx.fillStyle = a.element === 'H' ? '#0f172a' : '#f8fafc';
          ctx.font = `bold ${Math.max(10, Math.round(r * 0.62))}px Inter, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          if (a.element !== 'H') {
            ctx.lineWidth = 2.6;
            ctx.strokeStyle = 'rgba(15, 23, 42, 0.72)';
            ctx.strokeText(a.element, a.p.sx, a.p.sy);
          }
          ctx.fillText(a.element, a.p.sx, a.p.sy);
        },
      });
    }

    drawList.sort((u, v) => u.z - v.z);
    for (const item of drawList) item.draw();

    // Optional polar dipole arrow
    if (activeMol.dipoleVec) {
      const origin = project(0, 0, 0);
      const tip = project(...activeMol.dipoleVec);
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(origin.sx, origin.sy);
      ctx.lineTo(tip.sx, tip.sy);
      ctx.stroke();
      ctx.fillStyle = '#f59e0b';
      ctx.font = 'bold 11px Inter, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`Dipole μ = ${activeMol.dipoleMoment}`, 12, H - 14);
    }
  }, [activeMol, darkMode, rotX, rotY]);

  const curve = useMemo(
    () => computeTitrationCurve(acidKind, acidConc, acidVol, baseConc, 60),
    [acidConc, acidKind, acidVol, baseConc],
  );
  const currentPh = useMemo(
    () => solveExactPhAtVolume(acidKind, acidConc, acidVol, baseConc, addedBaseMl),
    [acidConc, acidKind, acidVol, addedBaseMl, baseConc],
  );
  const indState = useMemo(() => indicatorColorForPh(indicator, currentPh), [currentPh, indicator]);

  const titrationPod: Pod = useMemo(
    () => ({
      id: 'chem-titration',
      title: 'Exact Equilibrium Acid-Base Titration Curve',
      type: 'plotly',
      plot_kind: '2d',
      data: [
        {
          type: 'scatter',
          mode: 'lines',
          name: 'pH(V_base)',
          x: curve.volumesMl,
          y: curve.phValues,
          line: { color: '#14b8a6', width: 2.8 },
        },
        {
          type: 'scatter',
          mode: 'markers',
          name: 'Current Flask State',
          x: [addedBaseMl],
          y: [currentPh],
          marker: { color: '#ef4444', size: 11 },
        },
        {
          type: 'scatter',
          mode: 'markers',
          name: `Equivalence (${curve.equivalenceVolMl} mL)`,
          x: [curve.equivalenceVolMl],
          y: [curve.equivalencePh],
          marker: { color: '#f59e0b', size: 10, symbol: 'diamond' },
        },
      ],
      layout: {
        height: 310,
        margin: { l: 48, r: 20, t: 22, b: 40 },
        xaxis: { title: 'Added Base Volume V_NaOH (mL)' },
        yaxis: { title: 'pH', range: [0, 14] },
      },
    }),
    [addedBaseMl, currentPh, curve],
  );

  return (
    <section className="topic-page" style={{ animation: 'fadeIn 0.25s ease' }}>
      <div className="topic-hero-banner" style={{ borderLeft: '4px solid #14b8a6' }}>
        <div>
          <span className="topic-category-label" style={{ color: '#14b8a6' }}>
            Structural Chemistry &amp; Ionic Equilibria
          </span>
          <h1 className="topic-title-main">3D VSEPR Molecular Geometry &amp; Titration Lab</h1>
          <p className="topic-subtitle-text">
            Rotate 3D ball-and-stick VSEPR molecules to inspect hybridization and bond angles, alongside an exact charge-balance Acid-Base Titration solver with live pH indicator color shifts.
          </p>
        </div>
        <div className="topic-header-actions" style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {MOLECULES_3D.map((m) => (
            <button
              key={m.id}
              type="button"
              className={`filter-pill ${molId === m.id ? 'active' : ''}`}
              onClick={() => setMolId(m.id)}
            >
              {m.formula}
            </button>
          ))}
        </div>
      </div>

      <div className="frontier-two-col">
        {/* Interactive 3D VSEPR Canvas */}
        <div className="canvas-stage-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', flexWrap: 'wrap', gap: '8px' }}>
            <strong>3D VSEPR Orbit Viewer: {activeMol.name} ({activeMol.formula}) — Drag to Rotate</strong>
            <button type="button" className="btn-secondary-sm" onClick={() => setAutoSpin((s) => !s)}>
              {autoSpin ? 'Pause Spin' : 'Auto Rotate'}
            </button>
          </div>

          <canvas
            ref={molCanvasRef}
            width={480}
            height={300}
            onPointerDown={(e) => {
              setAutoSpin(false);
              dragPtrRef.current = { x: e.clientX, y: e.clientY };
            }}
            onPointerMove={(e) => {
              if (!dragPtrRef.current) return;
              const dx = e.clientX - dragPtrRef.current.x;
              const dy = e.clientY - dragPtrRef.current.y;
              setRotY((r) => r + dx * 0.012);
              setRotX((r) => Math.max(-1.4, Math.min(1.4, r + dy * 0.012)));
              dragPtrRef.current = { x: e.clientX, y: e.clientY };
            }}
            onPointerUp={() => { dragPtrRef.current = null; }}
            onPointerLeave={() => { dragPtrRef.current = null; }}
            style={{
              width: '100%',
              height: 'auto',
              borderRadius: '10px',
              border: '1px solid var(--border)',
              cursor: 'grab',
              touchAction: 'none',
            }}
          />

          <div className="kpi-grid-3" style={{ marginTop: '12px' }}>
            <div className="kpi-chip"><span>Geometry</span><strong>{activeMol.geometry}</strong></div>
            <div className="kpi-chip"><span>Hybrid / Angle</span><strong>{activeMol.hybridization} / {activeMol.bondAngle}</strong></div>
            <div className="kpi-chip"><span>Dipole Moment</span><strong>{activeMol.dipoleMoment}</strong></div>
          </div>
        </div>

        {/* Exact Acid-Base Titration Lab */}
        <div className="pod-card" style={{ padding: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', flexWrap: 'wrap', gap: '8px' }}>
            <h3 style={{ margin: 0, fontSize: '0.98rem' }}>Acid-Base Equilibrium &amp; Buffer Simulator</h3>
            {/* Live Colorimetric Flask Swatch */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <div
                style={{
                  width: '28px',
                  height: '28px',
                  borderRadius: '50% 50% 8px 8px',
                  background: indState.color,
                  border: '2px solid var(--border)',
                  transition: 'background 0.2s ease',
                }}
              />
              <span style={{ fontSize: '0.8rem', fontWeight: 600 }}>pH {currentPh.toFixed(2)} — {indState.label}</span>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginBottom: '10px' }}>
            <label style={{ fontSize: '0.82rem' }}>
              Analyte Acid ({acidVol} mL):
              <select value={acidKind} onChange={(e) => setAcidKind(e.target.value as AcidPresetKind)} style={{ width: '100%', padding: '5px', marginTop: '3px' }}>
                <option value="acetic">Weak: Acetic Acid CH₃COOH (pKa 4.76)</option>
                <option value="formic">Weak: Formic Acid HCOOH (pKa 3.75)</option>
                <option value="hf">Weak: Hydrofluoric Acid HF (pKa 3.17)</option>
                <option value="hcl">Strong: Hydrochloric Acid HCl</option>
              </select>
            </label>

            <label style={{ fontSize: '0.82rem' }}>
              Colorimetric Indicator:
              <select value={indicator} onChange={(e) => setIndicator(e.target.value as IndicatorKind)} style={{ width: '100%', padding: '5px', marginTop: '3px' }}>
                <option value="phenolphthalein">Phenolphthalein (pH 8.2–10.0)</option>
                <option value="bromothymol">Bromothymol Blue (pH 6.0–7.6)</option>
                <option value="methyl_orange">Methyl Orange (pH 3.1–4.4)</option>
              </select>
            </label>

            <label style={{ fontSize: '0.82rem' }}>
              [Acid] Molarity: <strong>{acidConc.toFixed(2)} M</strong>
              <input type="range" min={0.05} max={0.2} step={0.01} value={acidConc} onChange={(e) => setAcidConc(Number(e.target.value))} style={{ width: '100%' }} />
            </label>

            <label style={{ fontSize: '0.82rem' }}>
              [NaOH Base] Molarity: <strong>{baseConc.toFixed(2)} M</strong>
              <input type="range" min={0.05} max={0.2} step={0.01} value={baseConc} onChange={(e) => setBaseConc(Number(e.target.value))} style={{ width: '100%' }} />
            </label>

            <label style={{ fontSize: '0.82rem' }}>
              Acid Volume V_a: <strong>{acidVol} mL</strong>
              <input type="range" min={10} max={40} step={5} value={acidVol} onChange={(e) => setAcidVol(Number(e.target.value))} style={{ width: '100%' }} />
            </label>

            <label style={{ fontSize: '0.82rem' }}>
              Titrant Added V_NaOH: <strong>{addedBaseMl.toFixed(1)} mL</strong>
              <input type="range" min={0} max={60} step={0.5} value={addedBaseMl} onChange={(e) => setAddedBaseMl(Number(e.target.value))} style={{ width: '100%' }} />
            </label>
          </div>

          <PlotlyChart pod={titrationPod} darkMode={darkMode} />

          <div className="kpi-grid-3" style={{ marginTop: '8px' }}>
            <div className="kpi-chip"><span>Equiv Vol</span><strong>{curve.equivalenceVolMl} mL</strong></div>
            <div className="kpi-chip"><span>Equiv pH</span><strong>{curve.equivalencePh}</strong></div>
            <div className="kpi-chip">
              <span>{curve.pka ? 'Buffer pH (½ Eq)' : 'Strong Acid'}</span>
              <strong>{curve.halfEquivPh ?? 'No Buffer'}</strong>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
