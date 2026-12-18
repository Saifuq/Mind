import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PlotlyChart } from './PlotlyChart';
import { Pod } from '../types';
import {
  ActivationKind,
  DatasetKind,
  generateDataset,
  MlpNetwork,
  NetworkTelemetry,
  SamplePoint,
} from '../utils/neuralNet';

interface NeuralNetLabProps {
  darkMode: boolean;
}

export const NeuralNetLab: React.FC<NeuralNetLabProps> = ({ darkMode }) => {
  const [datasetKind, setDatasetKind] = useState<DatasetKind>('spiral');
  const [activation, setActivation] = useState<ActivationKind>('tanh');
  const [hiddenUnits, setHiddenUnits] = useState<number[]>([8, 6]);
  const [learningRate, setLearningRate] = useState(0.055);
  const [training, setTraining] = useState(true);
  const [telemetry, setTelemetry] = useState<NetworkTelemetry>({
    epoch: 0,
    loss: 0.693,
    accuracy: 50,
    layerGradNorms: [0, 0, 0],
  });
  const [lossHistory, setLossHistory] = useState<{ epoch: number; loss: number; acc: number }[]>([]);

  const samplesRef = useRef<SamplePoint[]>(generateDataset('spiral', 160));
  const netRef = useRef<MlpNetwork>(new MlpNetwork([8, 6], 'tanh'));
  const boundaryCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const offscreenRef = useRef<HTMLCanvasElement | null>(null);
  const topologyCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const rebuildNetwork = useCallback(
    (dKind: DatasetKind, act: ActivationKind, layers: number[]) => {
      samplesRef.current = generateDataset(dKind, 160);
      netRef.current = new MlpNetwork(layers, act);
      // Warm up 12 epochs immediately for crisp visual feedback
      const hist: { epoch: number; loss: number; acc: number }[] = [];
      let latest: NetworkTelemetry = { epoch: 0, loss: 0.693, accuracy: 50, layerGradNorms: [] };
      for (let e = 0; e < 12; e++) {
        latest = netRef.current.trainStep(samplesRef.current, learningRate);
        hist.push({ epoch: latest.epoch, loss: latest.loss, acc: latest.accuracy });
      }
      setTelemetry(latest);
      setLossHistory(hist);
    },
    [learningRate],
  );

  useEffect(() => {
    rebuildNetwork(datasetKind, activation, hiddenUnits);
  }, [activation, datasetKind, hiddenUnits, rebuildNetwork]);

  const drawCanvases = useCallback(() => {
    const bCanvas = boundaryCanvasRef.current;
    const tCanvas = topologyCanvasRef.current;
    const net = netRef.current;
    const pts = samplesRef.current;

    if (bCanvas) {
      const ctx = bCanvas.getContext('2d');
      if (ctx) {
        const W = bCanvas.width;
        const H = bCanvas.height;
        const gridRes = 56;
        const img = ctx.createImageData(gridRes, gridRes);
        const data = img.data;

        for (let py = 0; py < gridRes; py++) {
          const yCoord = 1.15 - (py / (gridRes - 1)) * 2.3;
          for (let px = 0; px < gridRes; px++) {
            const xCoord = (px / (gridRes - 1)) * 2.3 - 1.15;
            const p = net.predict(xCoord, yCoord).prob;
            const idx = (py * gridRes + px) * 4;
            // Class 0 = Coral Amber (#f97316), Class 1 = Electric Cyan (#06b6d4)
            const r = Math.round((1 - p) * 245 + p * 14);
            const g = Math.round((1 - p) * 120 + p * 175);
            const b = Math.round((1 - p) * 45 + p * 230);
            data[idx] = r;
            data[idx + 1] = g;
            data[idx + 2] = b;
            data[idx + 3] = darkMode ? 170 : 140;
          }
        }

        if (!offscreenRef.current) offscreenRef.current = document.createElement('canvas');
        const off = offscreenRef.current;
        if (off.width !== gridRes || off.height !== gridRes) {
          off.width = gridRes;
          off.height = gridRes;
        }
        const octx = off.getContext('2d');
        if (octx) {
          octx.putImageData(img, 0, 0);
          ctx.clearRect(0, 0, W, H);
          ctx.fillStyle = darkMode ? '#090d16' : '#ffffff';
          ctx.fillRect(0, 0, W, H);
          ctx.imageSmoothingEnabled = true;
          ctx.drawImage(off, 0, 0, W, H);
        }

        // Draw training samples
        for (const pt of pts) {
          const sx = ((pt.x + 1.15) / 2.3) * W;
          const sy = ((1.15 - pt.y) / 2.3) * H;
          ctx.beginPath();
          ctx.arc(sx, sy, 4.4, 0, Math.PI * 2);
          ctx.fillStyle = pt.label === 1 ? '#06b6d4' : '#f97316';
          ctx.fill();
          ctx.lineWidth = 1.4;
          ctx.strokeStyle = darkMode ? '#0f172a' : '#ffffff';
          ctx.stroke();
        }
      }
    }

    if (tCanvas) {
      const ctx = tCanvas.getContext('2d');
      if (ctx) {
        const W = tCanvas.width;
        const H = tCanvas.height;
        ctx.clearRect(0, 0, W, H);
        const layers = net.layerSizes;
        const xPad = 48;
        const xs = layers.map((_, li) => xPad + (li / (layers.length - 1)) * (W - 2 * xPad));
        const pos = layers.map((count, li) =>
          Array.from({ length: count }, (__, ni) => ({
            x: xs[li],
            y: ((ni + 1) / (count + 1)) * H,
          })),
        );

        // Edges colored by weight sign and glowing with gradient magnitude
        for (let l = 0; l < net.weights.length; l++) {
          for (let i = 0; i < net.weights[l].length; i++) {
            for (let j = 0; j < net.weights[l][i].length; j++) {
              const w = net.weights[l][i][j];
              const g = Math.abs(net.lastGrads[l][i][j]);
              const from = pos[l][j];
              const to = pos[l + 1][i];
              ctx.beginPath();
              ctx.moveTo(from.x, from.y);
              ctx.lineTo(to.x, to.y);
              const alphaW = Math.min(0.9, 0.16 + Math.abs(w) * 0.25 + g * 2.5);
              ctx.strokeStyle = w >= 0 ? `rgba(6, 182, 212, ${alphaW})` : `rgba(249, 115, 22, ${alphaW})`;
              ctx.lineWidth = Math.max(0.7, Math.min(4.2, Math.abs(w) * 1.1));
              ctx.stroke();
            }
          }
        }

        // Neurons
        for (let l = 0; l < layers.length; l++) {
          for (let ni = 0; ni < layers[l]; ni++) {
            const p = pos[l][ni];
            ctx.beginPath();
            ctx.arc(p.x, p.y, 9, 0, Math.PI * 2);
            ctx.fillStyle = l === 0 ? '#64748b' : l === layers.length - 1 ? '#8b5cf6' : darkMode ? '#1e293b' : '#e2e8f0';
            ctx.fill();
            ctx.strokeStyle = darkMode ? '#e2e8f0' : '#334155';
            ctx.lineWidth = 1.6;
            ctx.stroke();
          }
        }
      }
    }
  }, [darkMode]);

  useEffect(() => {
    let timerId = 0;
    const tick = () => {
      if (training) {
        const res = netRef.current.trainStep(samplesRef.current, learningRate);
        setTelemetry(res);
        if (res.epoch % 4 === 0) {
          setLossHistory((prev) => [...prev.slice(-110), { epoch: res.epoch, loss: res.loss, acc: res.accuracy }]);
        }
      }
      drawCanvases();
      timerId = window.setTimeout(tick, 45);
    };
    timerId = window.setTimeout(tick, 45);
    return () => window.clearTimeout(timerId);
  }, [drawCanvases, learningRate, training]);

  const lossPod: Pod = useMemo(
    () => ({
      id: 'nn-loss',
      title: 'Binary Cross-Entropy Loss & Accuracy',
      type: 'plotly',
      plot_kind: '2d',
      data: [
        {
          type: 'scatter',
          mode: 'lines',
          name: 'Loss (BCE)',
          x: lossHistory.map((h) => h.epoch),
          y: lossHistory.map((h) => h.loss),
          line: { color: '#ef4444', width: 2.3 },
        },
        {
          type: 'scatter',
          mode: 'lines',
          name: 'Accuracy %',
          x: lossHistory.map((h) => h.epoch),
          y: lossHistory.map((h) => h.acc),
          yaxis: 'y2',
          line: { color: '#10b981', width: 2.1 },
        },
      ],
      layout: {
        height: 230,
        margin: { l: 46, r: 46, t: 20, b: 34 },
        xaxis: { title: 'Epoch' },
        yaxis: { title: 'Loss' },
        yaxis2: { title: 'Acc %', overlaying: 'y', side: 'right', range: [0, 105] },
      },
    }),
    [lossHistory],
  );

  return (
    <section className="topic-page" style={{ animation: 'fadeIn 0.25s ease' }}>
      <div className="topic-hero-banner" style={{ borderLeft: '4px solid #ec4899' }}>
        <div>
          <span className="topic-category-label" style={{ color: '#ec4899' }}>
            Deep Learning &amp; Non-Convex Optimization
          </span>
          <h1 className="topic-title-main">Neural Network &amp; Backpropagation Lab</h1>
          <p className="topic-subtitle-text">
            Train a real Multi-Layer Perceptron with Adam backpropagation on non-linear 2D manifolds. Watch decision boundaries warp live and inspect per-layer gradient flow ∂L/∂W.
          </p>
        </div>
        <div className="topic-header-actions" style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {(['spiral', 'xor', 'circle', 'moon'] as DatasetKind[]).map((d) => (
            <button
              key={d}
              type="button"
              className={`filter-pill ${datasetKind === d ? 'active' : ''}`}
              onClick={() => setDatasetKind(d)}
            >
              {d === 'spiral' ? 'Two Spirals' : d === 'xor' ? 'XOR Quadrants' : d === 'circle' ? 'Concentric Rings' : 'Two Moons'}
            </button>
          ))}
          <button type="button" className="btn-secondary-sm" onClick={() => setTraining((t) => !t)}>
            {training ? 'Pause Training' : 'Resume Training'}
          </button>
          <button type="button" className="btn-secondary-sm" onClick={() => rebuildNetwork(datasetKind, activation, hiddenUnits)}>
            Reset Weights
          </button>
        </div>
      </div>

      <div className="frontier-two-col">
        <div className="canvas-stage-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', flexWrap: 'wrap', gap: '8px' }}>
            <strong>2D Learned Decision Manifold (Epoch {telemetry.epoch})</strong>
            <div style={{ display: 'flex', gap: '8px' }}>
              <span className="kpi-chip" style={{ padding: '4px 10px' }}>Loss: <strong>{telemetry.loss}</strong></span>
              <span className="kpi-chip" style={{ padding: '4px 10px' }}>Acc: <strong style={{ color: '#10b981' }}>{telemetry.accuracy}%</strong></span>
            </div>
          </div>
          <canvas
            ref={boundaryCanvasRef}
            width={440}
            height={360}
            style={{ width: '100%', height: 'auto', borderRadius: '10px', border: '1px solid var(--border)' }}
          />
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div className="pod-card" style={{ padding: '14px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', flexWrap: 'wrap', gap: '8px' }}>
              <h3 style={{ margin: 0, fontSize: '0.96rem' }}>Synaptic Weights &amp; Gradient Topology</h3>
              <div style={{ display: 'flex', gap: '6px' }}>
                {(['tanh', 'relu', 'sigmoid'] as ActivationKind[]).map((a) => (
                  <button
                    key={a}
                    type="button"
                    className={`filter-pill ${activation === a ? 'active' : ''}`}
                    onClick={() => setActivation(a)}
                  >
                    {a}
                  </button>
                ))}
              </div>
            </div>

            <canvas
              ref={topologyCanvasRef}
              width={460}
              height={175}
              style={{ width: '100%', height: 'auto', borderRadius: '8px', background: darkMode ? '#090d16' : '#f8fafc', border: '1px solid var(--border)' }}
            />

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginTop: '10px' }}>
              <label style={{ fontSize: '0.84rem' }}>
                Hidden Layers:
                <select
                  value={hiddenUnits.join(',')}
                  onChange={(e) => setHiddenUnits(e.target.value.split(',').map(Number))}
                  style={{ width: '100%', marginTop: '4px', padding: '6px' }}
                >
                  <option value="6">Shallow [6]</option>
                  <option value="8,6">Deep [8, 6]</option>
                  <option value="10,8,6">Expressive [10, 8, 6]</option>
                </select>
              </label>

              <label style={{ fontSize: '0.84rem' }}>
                Learning Rate η: <strong>{learningRate.toFixed(3)}</strong>
                <input
                  type="range"
                  min={0.005}
                  max={0.12}
                  step={0.005}
                  value={learningRate}
                  onChange={(e) => setLearningRate(Number(e.target.value))}
                  style={{ width: '100%' }}
                />
              </label>
            </div>

            <div style={{ marginTop: '8px', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
              Layer Gradient Norms ‖∂L/∂W‖₂:{' '}
              {telemetry.layerGradNorms.map((g, i) => `L${i + 1}: ${g}`).join('  |  ')}
            </div>
          </div>

          <div className="pod-card" style={{ padding: '14px' }}>
            <PlotlyChart pod={lossPod} darkMode={darkMode} />
          </div>
        </div>
      </div>
    </section>
  );
};
