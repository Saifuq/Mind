import React, { useEffect, useRef, useState } from 'react';
import { Pod } from '../types';

declare global {
  interface Window {
    Plotly?: {
      react: (el: HTMLElement, data: unknown[], layout: Record<string, unknown>, config?: Record<string, unknown>) => Promise<void>;
      purge: (el: HTMLElement) => void;
    };
  }
}

interface PlotlyChartProps {
  pod: Pod;
  darkMode: boolean;
}

export const PlotlyChart: React.FC<PlotlyChartProps> = ({ pod, darkMode }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [traces, setTraces] = useState<Record<string, unknown>[]>(pod.data ?? []);
  const [params, setParams] = useState<Record<string, number>>(() => {
    const init: Record<string, number> = {};
    (pod.interactive_params ?? []).forEach((p) => {
      init[p] = 1;
    });
    return init;
  });
  const [xmin, setXmin] = useState<number>(-8);
  const [xmax, setXmax] = useState<number>(8);
  const [showTangent, setShowTangent] = useState<boolean>(false);
  const [x0, setX0] = useState<number>(1);
  const [plotlyReady, setPlotlyReady] = useState<boolean>(typeof window !== 'undefined' && Boolean(window.Plotly));

  useEffect(() => {
    setTraces(pod.data ?? []);
    const init: Record<string, number> = {};
    (pod.interactive_params ?? []).forEach((p) => {
      init[p] = 1;
    });
    setParams(init);
    setShowTangent(false);
  }, [pod]);

  useEffect(() => {
    if (window.Plotly) {
      setPlotlyReady(true);
      return;
    }
    const timer = window.setInterval(() => {
      if (window.Plotly) {
        setPlotlyReady(true);
        window.clearInterval(timer);
      }
    }, 100);
    return () => window.clearInterval(timer);
  }, []);

  // Live re-evaluation when interactive parameters or tangent inspector change
  useEffect(() => {
    if (!pod.interactive_expr) return;
    if (!showTangent && (pod.interactive_params ?? []).length === 0 && xmin === -8 && xmax === 8) return;

    const controller = new AbortController();
    fetch('/api/evaluate_plot', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        expr: pod.interactive_expr,
        params,
        xmin,
        xmax,
        x0: showTangent ? x0 : null,
      }),
      signal: controller.signal,
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((res) => {
        if (res && Array.isArray(res.data)) {
          setTraces(res.data);
        }
      })
      .catch(() => {});

    return () => controller.abort();
  }, [pod.interactive_expr, pod.interactive_params, params, xmin, xmax, showTangent, x0]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || !plotlyReady || !window.Plotly) return;

    const paperBg = darkMode ? '#141720' : '#ffffff';
    const plotBg = darkMode ? '#10131c' : '#fafaf9';
    const fg = darkMode ? '#e2e8f0' : '#1e293b';
    const grid = darkMode ? 'rgba(148,163,184,0.14)' : 'rgba(15,23,42,0.08)';
    const zero = darkMode ? 'rgba(226,232,240,0.35)' : 'rgba(15,23,42,0.28)';

    const baseLayout: Record<string, unknown> = {
      ...(pod.layout ?? {}),
      autosize: true,
      height: pod.plot_kind === '3d' ? 430 : 360,
      margin: pod.plot_kind === '3d' ? { l: 10, r: 10, t: 42, b: 10 } : { l: 52, r: 28, t: 42, b: 64 },
      paper_bgcolor: paperBg,
      plot_bgcolor: plotBg,
      font: { family: 'Inter, system-ui, sans-serif', color: fg, size: 12 },
      legend: { orientation: 'h', y: -0.24, x: 0 },
    };

    if (pod.plot_kind === '3d') {
      const scene = ((pod.layout ?? {}).scene as Record<string, unknown>) || {};
      baseLayout.scene = {
        ...scene,
        xaxis: { ...((scene.xaxis as Record<string, unknown>) || {}), gridcolor: grid, backgroundcolor: plotBg },
        yaxis: { ...((scene.yaxis as Record<string, unknown>) || {}), gridcolor: grid, backgroundcolor: plotBg },
        zaxis: { ...((scene.zaxis as Record<string, unknown>) || {}), gridcolor: grid, backgroundcolor: plotBg },
      };
    } else if (pod.plot_kind !== 'pie') {
      baseLayout.xaxis = {
        ...(((pod.layout ?? {}).xaxis as Record<string, unknown>) || {}),
        gridcolor: grid,
        zerolinecolor: zero,
      };
      baseLayout.yaxis = {
        ...(((pod.layout ?? {}).yaxis as Record<string, unknown>) || {}),
        gridcolor: grid,
        zerolinecolor: zero,
      };
    }

    window.Plotly.react(el, traces, baseLayout, {
      responsive: true,
      displaylogo: false,
      modeBarButtonsToRemove: ['lasso2d', 'select2d'],
    });
  }, [traces, pod.layout, pod.plot_kind, darkMode, plotlyReady]);

  useEffect(() => {
    const el = containerRef.current;
    return () => {
      if (el && window.Plotly) {
        try {
          window.Plotly.purge(el);
        } catch {
          // ignore cleanup
        }
      }
    };
  }, []);

  const hasControls = Boolean(pod.interactive_expr);

  return (
    <div className="plotly-pod-wrap">
      {hasControls && (
        <div className="plot-controls-bar">
          {(pod.interactive_params ?? []).map((p) => (
            <label key={p} className="plot-slider-chip">
              <span className="mono">{p} = {params[p]?.toFixed(2)}</span>
              <input
                type="range"
                min={-5}
                max={5}
                step={0.1}
                value={params[p] ?? 1}
                onChange={(e) => setParams((prev) => ({ ...prev, [p]: parseFloat(e.target.value) }))}
              />
            </label>
          ))}

          <label className="plot-slider-chip">
            <span>Domain [{xmin}, {xmax}]</span>
            <input
              type="range"
              min={2}
              max={25}
              step={1}
              value={xmax}
              onChange={(e) => {
                const v = parseInt(e.target.value, 10);
                setXmin(-v);
                setXmax(v);
              }}
            />
          </label>

          <label className="plot-toggle-chip">
            <input
              type="checkbox"
              checked={showTangent}
              onChange={(e) => setShowTangent(e.target.checked)}
            />
            <span>Tangent Inspector</span>
          </label>

          {showTangent && (
            <label className="plot-slider-chip">
              <span className="mono">x₀ = {x0.toFixed(2)}</span>
              <input
                type="range"
                min={xmin + 0.5}
                max={xmax - 0.5}
                step={0.1}
                value={x0}
                onChange={(e) => setX0(parseFloat(e.target.value))}
              />
            </label>
          )}
        </div>
      )}

      {!plotlyReady && <div className="plot-loading">Loading interactive graph engine…</div>}
      <div ref={containerRef} className="plotly-canvas" />
    </div>
  );
};
