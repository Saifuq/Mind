import React, { useMemo, useState } from 'react';
import { MathText } from './MathText';
import { PlotlyChart } from './PlotlyChart';
import { Pod } from '../types';
import {
  computeWaveletScalogram,
  runCompressiveSensingIsta,
  WaveletSignalKind,
} from '../utils/sparseWavelet';

interface SparseWaveletLabProps {
  darkMode: boolean;
}

export const SparseWaveletLab: React.FC<SparseWaveletLabProps> = ({ darkMode }) => {
  const [subTab, setSubTab] = useState<'cs' | 'wavelet'>('cs');

  // Compressive Sensing controls
  const [sampleRatio, setSampleRatio] = useState(0.28);
  const [sparsityK, setSparsityK] = useState(3);
  const [lambdaReg, setLambdaReg] = useState(0.14);

  // Wavelet controls
  const [sigKind, setSigKind] = useState<WaveletSignalKind>('chirp_burst');

  const cs = useMemo(
    () => runCompressiveSensingIsta(sampleRatio, sparsityK, lambdaReg),
    [lambdaReg, sampleRatio, sparsityK],
  );

  const cwt = useMemo(() => computeWaveletScalogram(sigKind), [sigKind]);

  const csTimePod: Pod = useMemo(
    () => ({
      id: 'cs-time',
      title: `Sub-Nyquist Time Recovery (${cs.m}/${cs.n} Samples = ${Math.round((cs.m / cs.n) * 100)}%)`,
      type: 'plotly',
      plot_kind: '2d',
      data: [
        { type: 'scatter', mode: 'lines', name: 'Ground Truth x(t)', x: cs.t, y: cs.trueSignal, line: { color: darkMode ? '#94a3b8' : '#334155', width: 2.2 } },
        { type: 'scatter', mode: 'lines', name: 'L₁ FISTA Recovery', x: cs.t, y: cs.l1Recon, line: { color: '#10b981', width: 2.6 } },
        { type: 'scatter', mode: 'lines', name: 'L₂ Aliased Least-Sq', x: cs.t, y: cs.l2Recon, line: { color: '#ef4444', width: 1.5, dash: 'dot' } },
        { type: 'scatter', mode: 'markers', name: 'Observed Samples y', x: cs.sampledTimes, y: cs.sampledVals, marker: { color: '#f59e0b', size: 8 } },
      ],
      layout: {
        height: 300,
        margin: { l: 46, r: 18, t: 22, b: 36 },
        xaxis: { title: 'Sample Index n' },
        yaxis: { title: 'Amplitude' },
      },
    }),
    [cs, darkMode],
  );

  const csSpecPod: Pod = useMemo(
    () => ({
      id: 'cs-spec',
      title: 'Sparse DCT Spectrum |sₖ| (L₁ Exact Support vs L₂ Spectral Leakage)',
      type: 'plotly',
      plot_kind: '2d',
      data: [
        { type: 'bar', name: 'L₂ Aliased Spectrum', x: cs.indices, y: cs.l2Spectrum, marker: { color: 'rgba(239, 68, 68, 0.45)' } },
        { type: 'bar', name: 'L₁ Recovered Support', x: cs.indices, y: cs.l1Spectrum, marker: { color: '#10b981' } },
        { type: 'scatter', mode: 'markers', name: 'True Support |s*|', x: cs.indices, y: cs.trueSpectrum, marker: { color: '#f59e0b', size: 7 } },
      ],
      layout: {
        height: 255,
        barmode: 'overlay',
        margin: { l: 46, r: 18, t: 22, b: 36 },
        xaxis: { title: 'DCT Frequency Mode k' },
        yaxis: { title: '|Coefficient|' },
      },
    }),
    [cs],
  );

  const cwtHeatmapPod: Pod = useMemo(
    () => ({
      id: 'cwt-scalogram',
      title: 'Continuous Morlet Wavelet Scalogram |W(τ, f)| (Time × Frequency)',
      type: 'plotly',
      plot_kind: '2d',
      data: [
        {
          type: 'heatmap',
          z: cwt.cwtPower,
          x: cwt.cwtTime,
          y: cwt.cwtFreqs,
          colorscale: darkMode ? 'Electric' : 'Jet',
        },
      ],
      layout: {
        height: 315,
        margin: { l: 50, r: 20, t: 22, b: 38 },
        xaxis: { title: 'Time τ (s)' },
        yaxis: { title: 'Frequency f (Hz)' },
      },
    }),
    [cwt, darkMode],
  );

  const fftComparePod: Pod = useMemo(
    () => ({
      id: 'cwt-fft',
      title: 'Global FFT Magnitude Spectrum (No Time Localization)',
      type: 'plotly',
      plot_kind: '2d',
      data: [
        {
          type: 'scatter',
          mode: 'lines',
          fill: 'tozeroy',
          name: '|X(f)|',
          x: cwt.fftFreqs,
          y: cwt.fftMag,
          line: { color: '#8b5cf6', width: 2.2 },
        },
      ],
      layout: {
        height: 240,
        margin: { l: 46, r: 18, t: 22, b: 36 },
        xaxis: { title: 'Frequency (Hz)' },
        yaxis: { title: 'Magnitude' },
      },
    }),
    [cwt],
  );

  return (
    <section className="topic-page" style={{ animation: 'fadeIn 0.25s ease' }}>
      <div className="topic-hero-banner" style={{ borderLeft: '4px solid #8b5cf6' }}>
        <div>
          <span className="topic-category-label" style={{ color: '#8b5cf6' }}>
            Modern Signal Processing, MRI/CT Recovery &amp; Harmonic Analysis
          </span>
          <h1 className="topic-title-main">Compressive Sensing (L₁) &amp; Wavelet Scalogram Lab</h1>
          <p className="topic-subtitle-text">
            Recover sparse multi-tone signals below the classical Nyquist sampling barrier using FISTA L₁ convex pursuit, or contrast Morlet continuous Wavelets against global FFTs on non-stationary chirps.
          </p>
        </div>
        <div className="topic-header-actions" style={{ display: 'flex', gap: '8px' }}>
          <button type="button" className={`filter-pill ${subTab === 'cs' ? 'active' : ''}`} onClick={() => setSubTab('cs')}>
            L₁ Compressive Sensing
          </button>
          <button type="button" className={`filter-pill ${subTab === 'wavelet' ? 'active' : ''}`} onClick={() => setSubTab('wavelet')}>
            Morlet Wavelet vs FFT
          </button>
        </div>
      </div>

      {subTab === 'cs' ? (
        <div className="frontier-two-col">
          <div className="pod-card" style={{ padding: '16px' }}>
            <h3 style={{ marginTop: 0, marginBottom: '8px', fontSize: '0.98rem' }}>Sub-Nyquist FISTA Recovery Controls</h3>
            <MathText
              latex="\hat{s} = \arg\min_{s}\; \frac{1}{2}\|R_\Omega \Psi s - y\|_2^2 + \lambda \|s\|_1"
              displayMode
            />

            <div style={{ display: 'grid', gap: '10px', marginTop: '12px' }}>
              <label style={{ fontSize: '0.84rem' }}>
                Observed Sub-Nyquist Ratio M / N: <strong>{Math.round(sampleRatio * 100)}% ({cs.m}/{cs.n})</strong>
                <input type="range" min={0.14} max={0.75} step={0.02} value={sampleRatio} onChange={(e) => setSampleRatio(Number(e.target.value))} style={{ width: '100%' }} />
              </label>
              <label style={{ fontSize: '0.84rem' }}>
                Active Sparse Modes K: <strong>{sparsityK} DCT Frequencies</strong>
                <input type="range" min={1} max={5} step={1} value={sparsityK} onChange={(e) => setSparsityK(Number(e.target.value))} style={{ width: '100%' }} />
              </label>
              <label style={{ fontSize: '0.84rem' }}>
                Sparsity Penalty λ: <strong>{lambdaReg.toFixed(2)}</strong>
                <input type="range" min={0.03} max={0.5} step={0.01} value={lambdaReg} onChange={(e) => setLambdaReg(Number(e.target.value))} style={{ width: '100%' }} />
              </label>
            </div>

            <div className="kpi-grid-3" style={{ marginTop: '12px' }}>
              <div className="kpi-chip"><span>L₁ Recovery SNR</span><strong style={{ color: '#10b981' }}>{cs.snrL1Db} dB</strong></div>
              <div className="kpi-chip"><span>L₂ Baseline SNR</span><strong style={{ color: '#ef4444' }}>{cs.snrL2Db} dB</strong></div>
              <div className="kpi-chip"><span>Subsampling</span><strong>{(cs.n / cs.m).toFixed(1)}× Below N</strong></div>
            </div>

            <div style={{ marginTop: '12px' }}>
              <PlotlyChart pod={csSpecPod} darkMode={darkMode} />
            </div>
          </div>

          <div className="pod-card" style={{ padding: '16px' }}>
            <PlotlyChart pod={csTimePod} darkMode={darkMode} />
          </div>
        </div>
      ) : (
        <div className="frontier-two-col">
          <div className="pod-card" style={{ padding: '16px' }}>
            <h3 style={{ marginTop: 0, marginBottom: '10px', fontSize: '0.98rem' }}>Non-Stationary Signal Testbed</h3>
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '12px' }}>
              <button type="button" className={`filter-pill ${sigKind === 'chirp_burst' ? 'active' : ''}`} onClick={() => setSigKind('chirp_burst')}>
                Linear Chirp + Glitch
              </button>
              <button type="button" className={`filter-pill ${sigKind === 'freq_hops' ? 'active' : ''}`} onClick={() => setSigKind('freq_hops')}>
                Frequency Hops (10→28→16 Hz)
              </button>
              <button type="button" className={`filter-pill ${sigKind === 'dual_glitches' ? 'active' : ''}`} onClick={() => setSigKind('dual_glitches')}>
                Twin Transient Bursts
              </button>
            </div>
            <MathText
              latex="W_x(\tau, s) = \frac{1}{\sqrt{s}} \int x(t)\,\psi^*\!\left(\frac{t - \tau}{s}\right)dt"
              displayMode
            />
            <div style={{ marginTop: '12px' }}>
              <PlotlyChart pod={fftComparePod} darkMode={darkMode} />
            </div>
          </div>

          <div className="pod-card" style={{ padding: '16px' }}>
            <PlotlyChart pod={cwtHeatmapPod} darkMode={darkMode} />
          </div>
        </div>
      )}
    </section>
  );
};
