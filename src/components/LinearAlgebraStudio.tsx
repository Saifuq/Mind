import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Compass, Grid, Play, Share2, Sparkles, Zap } from 'lucide-react';
import { MathText } from './MathText';

interface LinearAlgebraStudioProps {
  onSolveInMind: (query: string) => void;
  onShareLink?: () => void;
}

interface LinAlgResult {
  rows: number;
  cols: number;
  matrix_latex: string;
  rref_latex: string;
  transpose_latex: string;
  pivots: number[];
  rank: number;
  nullity: number;
  rref_steps: { op: string; latex: string }[];
  singular_values: number[];
  condition_number: number | null;
  det?: string;
  det_numeric?: number;
  det_latex?: string;
  trace?: string;
  inverse_latex?: string;
  charpoly_latex?: string | null;
  eigenvalues: {
    value: string;
    latex: string;
    multiplicity: number;
    vectors_latex: string[];
    real: number;
    imag: number;
  }[];
  eigenvectors_numeric: { lambda: number; vec: number[] }[];
  solve_status?: string;
  solution?: number[];
  solution_latex?: string;
  residual_norm?: number;
}

interface ComplexNum {
  re: number;
  im: number;
}

const MATRIX_PRESETS_2X2: { label: string; mat: number[][]; b: number[] }[] = [
  { label: 'Symmetric Eigen', mat: [[2, 1], [1, 2]], b: [5, 4] },
  { label: 'Rotation 45°', mat: [[0.707, -0.707], [0.707, 0.707]], b: [1, 0] },
  { label: 'Horizontal Shear', mat: [[1, 1.2], [0, 1]], b: [3, 1] },
  { label: 'Stretch + Flip', mat: [[1.6, 0.4], [0.8, -0.9]], b: [2, 1] },
  { label: 'Singular Projection', mat: [[1, 2], [2, 4]], b: [3, 6] },
];

const MATRIX_PRESETS_3X3: { label: string; mat: number[][]; b: number[] }[] = [
  { label: 'Upper Triangular', mat: [[2, 1, -1], [0, 3, 2], [0, 0, 1]], b: [4, 7, 2] },
  { label: '3D Shear + Scale', mat: [[1, 0.5, 0], [0, 2, 0.5], [0.2, 0, 1.5]], b: [1, 2, 3] },
  { label: 'Symmetric PSD', mat: [[4, 1, 0], [1, 3, 1], [0, 1, 2]], b: [5, 5, 3] },
];

function evalConformal(z: ComplexNum, kind: 'id' | 'z2' | 'exp' | 'inv' | 'mobius'): ComplexNum {
  if (kind === 'id') return z;
  if (kind === 'z2') return { re: z.re * z.re - z.im * z.im, im: 2 * z.re * z.im };
  if (kind === 'exp') {
    const er = Math.exp(Math.max(-4, Math.min(4, z.re)));
    return { re: er * Math.cos(z.im), im: er * Math.sin(z.im) };
  }
  if (kind === 'inv') {
    const d = Math.max(0.08, z.re * z.re + z.im * z.im);
    return { re: z.re / d, im: -z.im / d };
  }
  // Mobius (z - 1)/(z + 1)
  const numRe = z.re - 1;
  const numIm = z.im;
  const denRe = z.re + 1;
  const denIm = z.im;
  const d = Math.max(0.08, denRe * denRe + denIm * denIm);
  return {
    re: (numRe * denRe + numIm * denIm) / d,
    im: (numIm * denRe - numRe * denIm) / d,
  };
}

export const LinearAlgebraStudio: React.FC<LinearAlgebraStudioProps> = ({ onSolveInMind, onShareLink }) => {
  const [subTab, setSubTab] = useState<'matrix' | 'complex'>('matrix');
  const [dim, setDim] = useState<2 | 3>(2);
  const [mat, setMat] = useState<number[][]>([[2, 1], [1, 2]]);
  const [vecB, setVecB] = useState<number[]>([5, 4]);
  const [morphT, setMorphT] = useState<number>(1.0);
  const [animating, setAnimating] = useState<boolean>(false);
  const [analysis, setAnalysis] = useState<LinAlgResult | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [copiedShare, setCopiedShare] = useState<boolean>(false);
  const matCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Complex Argand state
  const [z1, setZ1] = useState<ComplexNum>({ re: 1.4, im: 0.9 });
  const [z2, setZ2] = useState<ComplexNum>({ re: -0.8, im: 1.1 });
  const [powerN, setPowerN] = useState<number>(4);
  const [conformal, setConformal] = useState<'id' | 'z2' | 'exp' | 'inv' | 'mobius'>('z2');
  const [draggingHandle, setDraggingHandle] = useState<'z1' | 'z2' | null>(null);
  const argandCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const runAnalysis = useCallback(async (matrixVal: number[][], bVal: number[]) => {
    setLoading(true);
    try {
      const resp = await fetch('/api/linalg/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ matrix: matrixVal, b: bVal }),
      });
      if (resp.ok) {
        const data: LinAlgResult = await resp.json();
        setAnalysis(data);
      }
    } catch {
      // keep existing analysis if offline
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    runAnalysis(mat, vecB);
  }, [mat, vecB, runAnalysis]);

  const handleDimChange = (nextDim: 2 | 3) => {
    setDim(nextDim);
    if (nextDim === 2) {
      setMat([[2, 1], [1, 2]]);
      setVecB([5, 4]);
    } else {
      setMat([[2, 1, -1], [0, 3, 2], [0, 0, 1]]);
      setVecB([4, 7, 2]);
    }
  };

  // Morph animation I -> A
  useEffect(() => {
    if (!animating) return;
    let t = 0;
    let raf = 0;
    const step = () => {
      t += 0.02;
      if (t >= 1) {
        setMorphT(1);
        setAnimating(false);
        return;
      }
      setMorphT(t);
      raf = window.requestAnimationFrame(step);
    };
    raf = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(raf);
  }, [animating]);

  // Draw 2D Linear Transformation Grid
  useEffect(() => {
    if (subTab !== 'matrix' || dim !== 2) return;
    const canvas = matCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = canvas.width;
    const H = canvas.height;
    const cx = W / 2;
    const cy = H / 2;
    const unitPx = 46;

    const a00 = 1 - morphT + morphT * mat[0][0];
    const a01 = morphT * mat[0][1];
    const a10 = morphT * mat[1][0];
    const a11 = 1 - morphT + morphT * mat[1][1];

    const toPx = (x: number, y: number): [number, number] => [cx + x * unitPx, cy - y * unitPx];
    const warp = (x: number, y: number): [number, number] => toPx(a00 * x + a01 * y, a10 * x + a11 * y);

    ctx.fillStyle = '#070b14';
    ctx.fillRect(0, 0, W, H);

    // Subtle unwarped reference grid
    ctx.strokeStyle = 'rgba(148,163,184,0.12)';
    ctx.lineWidth = 1;
    for (let g = -6; g <= 6; g++) {
      const [xA, yA] = toPx(g, -5);
      const [xB, yB] = toPx(g, 5);
      ctx.beginPath();
      ctx.moveTo(xA, yA);
      ctx.lineTo(xB, yB);
      ctx.stroke();

      const [hxA, hyA] = toPx(-7, g);
      const [hxB, hyB] = toPx(7, g);
      ctx.beginPath();
      ctx.moveTo(hxA, hyA);
      ctx.lineTo(hxB, hyB);
      ctx.stroke();
    }

    // Warped cyan coordinate grid
    ctx.strokeStyle = 'rgba(56,189,248,0.34)';
    ctx.lineWidth = 1.2;
    for (let g = -5; g <= 5; g++) {
      const [vx1, vy1] = warp(g, -5);
      const [vx2, vy2] = warp(g, 5);
      ctx.beginPath();
      ctx.moveTo(vx1, vy1);
      ctx.lineTo(vx2, vy2);
      ctx.stroke();

      const [ux1, uy1] = warp(-5, g);
      const [ux2, uy2] = warp(5, g);
      ctx.beginPath();
      ctx.moveTo(ux1, uy1);
      ctx.lineTo(ux2, uy2);
      ctx.stroke();
    }

    // Unit parallelogram det(M)
    const detNow = a00 * a11 - a01 * a10;
    const p0 = toPx(0, 0);
    const pI = warp(1, 0);
    const pIJ = warp(1, 1);
    const pJ = warp(0, 1);
    ctx.fillStyle = detNow >= 0 ? 'rgba(124,58,237,0.28)' : 'rgba(225,29,72,0.30)';
    ctx.beginPath();
    ctx.moveTo(p0[0], p0[1]);
    ctx.lineTo(pI[0], pI[1]);
    ctx.lineTo(pIJ[0], pIJ[1]);
    ctx.lineTo(pJ[0], pJ[1]);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = detNow >= 0 ? '#a78bfa' : '#fb7185';
    ctx.stroke();

    // Eigenvector invariant lines (when real eigenvectors exist)
    if (analysis?.eigenvectors_numeric) {
      ctx.save();
      ctx.setLineDash([6, 4]);
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 1.6;
      analysis.eigenvectors_numeric.forEach((ev) => {
        if (ev.vec.length === 2) {
          const norm = Math.hypot(ev.vec[0], ev.vec[1]) || 1;
          const dx = (ev.vec[0] / norm) * 6;
          const dy = (ev.vec[1] / norm) * 6;
          const [e1x, e1y] = toPx(-dx, -dy);
          const [e2x, e2y] = toPx(dx, dy);
          ctx.beginPath();
          ctx.moveTo(e1x, e1y);
          ctx.lineTo(e2x, e2y);
          ctx.stroke();
        }
      });
      ctx.restore();
    }

    // Draw basis vectors i_hat & j_hat
    const drawArrow = (pEnd: [number, number], color: string, label: string) => {
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(p0[0], p0[1]);
      ctx.lineTo(pEnd[0], pEnd[1]);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(pEnd[0], pEnd[1], 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = 'bold 12px monospace';
      ctx.fillText(label, pEnd[0] + 7, pEnd[1] - 6);
    };
    drawArrow(pI, '#22c55e', `A·î (${a00.toFixed(1)}, ${a10.toFixed(1)})`);
    drawArrow(pJ, '#f43f5e', `A·ĵ (${a01.toFixed(1)}, ${a11.toFixed(1)})`);
  }, [subTab, dim, mat, morphT, analysis]);

  // Draw Interactive Argand & Conformal Map Canvas
  useEffect(() => {
    if (subTab !== 'complex') return;
    const canvas = argandCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = canvas.width;
    const H = canvas.height;
    const cx = W / 2;
    const cy = H / 2;
    const scale = 60;
    const toPx = (re: number, im: number): [number, number] => [cx + re * scale, cy - im * scale];

    ctx.fillStyle = '#070b14';
    ctx.fillRect(0, 0, W, H);

    // Axes & unit circle
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1;
    for (let g = -5; g <= 5; g++) {
      const [x1, y1] = toPx(g, -4);
      const [x2, y2] = toPx(g, 4);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      const [ax1, ay1] = toPx(-5, g);
      const [ax2, ay2] = toPx(5, g);
      ctx.beginPath();
      ctx.moveTo(ax1, ay1);
      ctx.lineTo(ax2, ay2);
      ctx.stroke();
    }
    ctx.strokeStyle = '#334155';
    ctx.beginPath();
    ctx.moveTo(0, cy);
    ctx.lineTo(W, cy);
    ctx.moveTo(cx, 0);
    ctx.lineTo(cx, H);
    ctx.stroke();

    // Unit circle
    ctx.strokeStyle = 'rgba(148,163,184,0.3)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(cx, cy, scale, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Conformal grid image w = f(z) for box [-1.6, 1.6]^2
    if (conformal !== 'id') {
      ctx.strokeStyle = 'rgba(56,189,248,0.42)';
      ctx.lineWidth = 1.2;
      for (let u = -1.6; u <= 1.61; u += 0.4) {
        ctx.beginPath();
        for (let i = 0; i <= 32; i++) {
          const v = -1.6 + (3.2 * i) / 32;
          const w = evalConformal({ re: u, im: v }, conformal);
          const [px, py] = toPx(w.re, w.im);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
        ctx.beginPath();
        for (let i = 0; i <= 32; i++) {
          const v = -1.6 + (3.2 * i) / 32;
          const w = evalConformal({ re: v, im: u }, conformal);
          const [px, py] = toPx(w.re, w.im);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
    }

    // Roots of z1^(1/n)
    const r1 = Math.hypot(z1.re, z1.im);
    const th1 = Math.atan2(z1.im, z1.re);
    const rootR = Math.pow(Math.max(0.05, r1), 1 / powerN);
    ctx.strokeStyle = 'rgba(34,197,94,0.75)';
    ctx.fillStyle = '#22c55e';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let k = 0; k <= powerN; k++) {
      const ang = (th1 + 2 * Math.PI * k) / powerN;
      const [rx, ry] = toPx(rootR * Math.cos(ang), rootR * Math.sin(ang));
      if (k === 0) ctx.moveTo(rx, ry);
      else ctx.lineTo(rx, ry);
    }
    ctx.stroke();
    for (let k = 0; k < powerN; k++) {
      const ang = (th1 + 2 * Math.PI * k) / powerN;
      const [rx, ry] = toPx(rootR * Math.cos(ang), rootR * Math.sin(ang));
      ctx.beginPath();
      ctx.arc(rx, ry, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Plot z1, z2, and product z1 * z2
    const prod: ComplexNum = {
      re: z1.re * z2.re - z1.im * z2.im,
      im: z1.re * z2.im + z1.im * z2.re,
    };
    const drawZ = (z: ComplexNum, col: string, lbl: string) => {
      const [px, py] = toPx(z.re, z.im);
      ctx.strokeStyle = col;
      ctx.fillStyle = col;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(px, py);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(px, py, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = 'bold 12px monospace';
      ctx.fillText(lbl, px + 8, py - 6);
    };
    drawZ(prod, '#f59e0b', `z₁·z₂`);
    drawZ(z1, '#a78bfa', `z₁`);
    drawZ(z2, '#38bdf8', `z₂`);
  }, [subTab, z1, z2, powerN, conformal]);

  const handleArgandPointer = (e: React.PointerEvent<HTMLCanvasElement>, kind: 'down' | 'move' | 'up') => {
    if (kind === 'up') {
      setDraggingHandle(null);
      return;
    }
    const canvas = argandCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const py = ((e.clientY - rect.top) / rect.height) * canvas.height;
    const re = (px - canvas.width / 2) / 60;
    const im = (canvas.height / 2 - py) / 60;

    if (kind === 'down') {
      const d1 = Math.hypot(re - z1.re, im - z1.im);
      const d2 = Math.hypot(re - z2.re, im - z2.im);
      setDraggingHandle(d1 <= d2 ? 'z1' : 'z2');
    } else if (kind === 'move' && draggingHandle) {
      const nextVal = { re: Number(re.toFixed(2)), im: Number(im.toFixed(2)) };
      if (draggingHandle === 'z1') setZ1(nextVal);
      else setZ2(nextVal);
    }
  };

  const z1Mag = Math.hypot(z1.re, z1.im);
  const z1AngDeg = (Math.atan2(z1.im, z1.re) * 180) / Math.PI;
  const z1PowMag = Math.pow(z1Mag, powerN);
  const z1PowAng = z1AngDeg * powerN;

  const mindQuery = useMemo(() => {
    if (subTab === 'complex') return `(${z1.re}+${z1.im}*I)^${powerN}`;
    return `eigenvalues ${JSON.stringify(mat)}`;
  }, [subTab, z1, powerN, mat]);

  return (
    <section className="workbench-shell" aria-label="Linear Algebra and Complex Plane Visual Studio">
      <div className="workbench-header">
        <div className="workbench-title-group">
          <Grid size={20} className="wb-ico-violet" />
          <div>
            <h2>Linear Algebra &amp; Complex Plane Studio</h2>
            <p>Live warped coordinate transformations, exact SymPy Gauss–Jordan RREF steps, eigenvalues, SVD, and draggable Argand conformal maps.</p>
          </div>
        </div>
        <div className="workbench-actions">
          <button type="button" className="cl-solve-btn" onClick={() => onSolveInMind(mindQuery)}>
            <Zap size={14} />
            <span>Solve in Mind</span>
          </button>
          {onShareLink && (
            <button
              type="button"
              className="cl-tool-btn"
              onClick={() => {
                onShareLink();
                setCopiedShare(true);
                window.setTimeout(() => setCopiedShare(false), 1800);
              }}
            >
              <Share2 size={14} />
              <span>{copiedShare ? 'Copied!' : 'Share'}</span>
            </button>
          )}
        </div>
      </div>

      <div className="wb-tabs">
        <button type="button" className={`wb-tab ${subTab === 'matrix' ? 'active' : ''}`} onClick={() => setSubTab('matrix')}>
          <Grid size={15} />
          <span>Matrix Transform, RREF &amp; Eigen/SVD</span>
        </button>
        <button type="button" className={`wb-tab ${subTab === 'complex' ? 'active' : ''}`} onClick={() => setSubTab('complex')}>
          <Compass size={15} />
          <span>Complex Argand &amp; Conformal Maps</span>
        </button>
      </div>

      {subTab === 'matrix' ? (
        <div className="wb-la-layout">
          <div className="wb-la-left">
            <div className="wb-controls-card">
              <div className="wb-row-between">
                <h3>Matrix A &amp; Vector b</h3>
                <div className="wb-seg">
                  <button type="button" className={dim === 2 ? 'active' : ''} onClick={() => handleDimChange(2)}>2×2</button>
                  <button type="button" className={dim === 3 ? 'active' : ''} onClick={() => handleDimChange(3)}>3×3</button>
                </div>
              </div>

              <div className="wb-presets-row">
                {(dim === 2 ? MATRIX_PRESETS_2X2 : MATRIX_PRESETS_3X3).map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    className="cl-mini-btn"
                    onClick={() => {
                      setMat(p.mat.map((r) => [...r]));
                      setVecB([...p.b]);
                    }}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              <div className="wb-matrix-editor">
                <div className="wb-mat-grid" style={{ gridTemplateColumns: `repeat(${dim}, 1fr)` }}>
                  {mat.map((row, ri) =>
                    row.map((val, ci) => (
                      <input
                        key={`${ri}-${ci}`}
                        type="number"
                        step="0.1"
                        className="wb-mat-cell mono"
                        value={val}
                        aria-label={`A[${ri + 1},${ci + 1}]`}
                        onChange={(e) => {
                          const nextV = Number(e.target.value);
                          setMat((prev) => prev.map((r, rIdx) => (rIdx === ri ? r.map((c, cIdx) => (cIdx === ci ? nextV : c)) : r)));
                        }}
                      />
                    ))
                  )}
                </div>
                <span className="wb-eq-sep">x =</span>
                <div className="wb-vec-col">
                  {vecB.map((bv, bi) => (
                    <input
                      key={bi}
                      type="number"
                      step="0.5"
                      className="wb-mat-cell mono"
                      value={bv}
                      aria-label={`b[${bi + 1}]`}
                      onChange={(e) => {
                        const nextB = Number(e.target.value);
                        setVecB((prev) => prev.map((v, idx) => (idx === bi ? nextB : v)));
                      }}
                    />
                  ))}
                </div>
              </div>

              {dim === 2 && (
                <>
                  <div className="wb-row-between">
                    <label className="wb-field" style={{ flex: 1 }}>
                      <span>Morph I → A ({Math.round(morphT * 100)}%)</span>
                      <input type="range" min={0} max={1} step={0.02} value={morphT} onChange={(e) => setMorphT(Number(e.target.value))} />
                    </label>
                    <button type="button" className="cl-mini-btn" onClick={() => setAnimating(true)}>
                      <Play size={13} />
                      <span>Animate</span>
                    </button>
                  </div>
                  <canvas ref={matCanvasRef} width={540} height={330} className="wb-canvas" />
                </>
              )}
            </div>
          </div>

          <div className="wb-la-right">
            <div className="wb-controls-card">
              <div className="wb-row-between">
                <h3>SymPy Exact Decomposition</h3>
                {loading && <span className="wb-muted-tag">Computing…</span>}
              </div>

              {analysis && (
                <>
                  <div className="wb-metrics-grid mono">
                    <div className="wb-metric"><span>det(A)</span><strong>{analysis.det ?? 'N/A'}</strong></div>
                    <div className="wb-metric"><span>Rank / Nullity</span><strong>{analysis.rank} / {analysis.nullity}</strong></div>
                    <div className="wb-metric"><span>Trace</span><strong>{analysis.trace ?? 'N/A'}</strong></div>
                    <div className="wb-metric"><span>Cond κ(A)</span><strong>{analysis.condition_number ?? '∞ (Singular)'}</strong></div>
                  </div>

                  {analysis.charpoly_latex && (
                    <div className="wb-katex-row">
                      <span className="wb-k-lbl">Characteristic Polynomial</span>
                      <MathText latex={analysis.charpoly_latex} />
                    </div>
                  )}

                  {analysis.eigenvalues.length > 0 && (
                    <div className="wb-katex-row">
                      <span className="wb-k-lbl">Eigenvalues &amp; Eigenvectors (gold rays on plot)</span>
                      <div className="wb-eig-list">
                        {analysis.eigenvalues.map((ev, idx) => (
                          <div key={idx} className="wb-eig-chip">
                            <MathText latex={`\\lambda_${idx + 1} = ${ev.latex}`} />
                            {ev.vectors_latex[0] && <MathText latex={`\\;\\vec{v} = ${ev.vectors_latex[0]}`} />}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="wb-katex-row">
                    <span className="wb-k-lbl">Singular Values (SVD Σ)</span>
                    <span className="mono">[ {analysis.singular_values.join(', ')} ]</span>
                  </div>

                  {analysis.solution_latex && (
                    <div className="wb-katex-row">
                      <span className="wb-k-lbl">Linear System Ax = b ({analysis.solve_status})</span>
                      <MathText latex={analysis.solution_latex} />
                    </div>
                  )}

                  {analysis.inverse_latex && (
                    <div className="wb-katex-row">
                      <span className="wb-k-lbl">Exact Inverse A⁻¹</span>
                      <MathText latex={`A^{-1} = ${analysis.inverse_latex}`} />
                    </div>
                  )}

                  <div className="wb-steps-box">
                    <div className="wb-k-lbl">
                      <Sparkles size={13} /> Step-by-Step Gauss–Jordan RREF Elimination
                    </div>
                    <div className="wb-steps-scroll">
                      {analysis.rref_steps.map((st, idx) => (
                        <div key={idx} className="wb-rref-step">
                          <span className="mono wb-op-name">{idx + 1}. {st.op}</span>
                          <MathText latex={st.latex} />
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="wb-grid">
          <div className="wb-canvas-card">
            <canvas
              ref={argandCanvasRef}
              width={740}
              height={420}
              className="wb-canvas"
              style={{ cursor: draggingHandle ? 'grabbing' : 'grab' }}
              onPointerDown={(e) => handleArgandPointer(e, 'down')}
              onPointerMove={(e) => handleArgandPointer(e, 'move')}
              onPointerUp={(e) => handleArgandPointer(e, 'up')}
              onPointerLeave={(e) => handleArgandPointer(e, 'up')}
            />
            <div className="wb-hud mono">
              <span>Drag z₁ (violet) or z₂ (cyan) directly on the plane</span>
              <span>Green polygon: {powerN}-th roots of z₁</span>
            </div>
          </div>

          <aside className="wb-controls-card">
            <h3>Argand &amp; Conformal Map</h3>
            <div className="wb-katex-row mono">
              <span>z₁ = {z1.re.toFixed(2)} + {z1.im.toFixed(2)}i</span>
              <span>Euler: {z1Mag.toFixed(2)}·e^(i·{z1AngDeg.toFixed(1)}°)</span>
            </div>
            <div className="wb-katex-row mono">
              <span>z₂ = {z2.re.toFixed(2)} + {z2.im.toFixed(2)}i</span>
              <span>|z₁^{powerN}| = {z1PowMag.toFixed(2)} ∠ {z1PowAng.toFixed(0)}°</span>
            </div>
            <label className="wb-field">
              <span>Power &amp; Root Order n = {powerN}</span>
              <input type="range" min={2} max={8} value={powerN} onChange={(e) => setPowerN(Number(e.target.value))} />
            </label>
            <label className="wb-field">
              <span>Conformal Grid Map w = f(z)</span>
              <select value={conformal} onChange={(e) => setConformal(e.target.value as typeof conformal)}>
                <option value="id">None (Argand Vectors Only)</option>
                <option value="z2">Square w = z² (Angle Doubling)</option>
                <option value="exp">Exponential w = eᶻ (Polar Mesh)</option>
                <option value="inv">Inversion w = 1/z</option>
                <option value="mobius">Möbius w = (z − 1)/(z + 1)</option>
              </select>
            </label>
          </aside>
        </div>
      )}
    </section>
  );
};
