import React, { useCallback, useEffect, useState } from 'react';
import { MathText } from './MathText';
import { PlotlyChart } from './PlotlyChart';

interface NotebookWorksheetProps {
  darkMode: boolean;
}

interface CellItem {
  id: string;
  code: string;
}

interface CellEvalResult {
  id: string;
  status: 'ok' | 'error' | 'empty';
  text: string;
  latex: string;
  plot_traces: Record<string, unknown>[] | null;
}

interface NotebookPreset {
  id: string;
  name: string;
  cells: string[];
}

const NOTEBOOK_PRESETS: NotebookPreset[] = [
  {
    id: 'damped_osc',
    name: 'Damped Harmonic Chain',
    cells: [
      'f = exp(-0.25*x) * cos(3*x)',
      'df = diff(f, x)',
      'area = integrate(f, (x, 0, pi))',
      'plot(f, df, (x, 0, 10))',
    ],
  },
  {
    id: 'taylor_series',
    name: 'Sinc Limit & Taylor Polynomial',
    cells: [
      'f = sin(x) / x',
      'L = limit(f, x, 0)',
      'T6 = 1 - x^2/6 + x^4/120 - x^6/5040',
      'plot(f, T6, (x, -5, 5))',
    ],
  },
  {
    id: 'matrix_alg',
    name: 'Matrix Eigenvalues & Determinant',
    cells: [
      'A = Matrix([[4, 1], [2, 3]])',
      'detA = det(A)',
      'evals = solve(det(A - x*Matrix([[1, 0], [0, 1]])), x)',
      'sum_check = N(sum_expr(1/k^2, (k, 1, oo)), 12)',
    ],
  },
];

export const NotebookWorksheet: React.FC<NotebookWorksheetProps> = ({ darkMode }) => {
  const [cells, setCells] = useState<CellItem[]>(
    NOTEBOOK_PRESETS[0].cells.map((code, i) => ({ id: `cell-${i + 1}`, code })),
  );
  const [results, setResults] = useState<Record<string, CellEvalResult>>({});
  const [running, setRunning] = useState(false);
  const [activePreset, setActivePreset] = useState(NOTEBOOK_PRESETS[0].id);

  const evaluateAll = useCallback(async (targetCells: CellItem[]) => {
    setRunning(true);
    try {
      const resp = await fetch('/api/notebook/evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cells: targetCells }),
      });
      const json = await resp.json();
      if (resp.ok && Array.isArray(json.results)) {
        const nextMap: Record<string, CellEvalResult> = {};
        for (const r of json.results as CellEvalResult[]) {
          nextMap[r.id] = r;
        }
        setResults(nextMap);
      }
    } catch {
      // Keep UI interactive even if backend offline
    } finally {
      setRunning(false);
    }
  }, []);

  useEffect(() => {
    evaluateAll(cells);
    // Run once on initial mount; explicit edits trigger re-evaluation via button or Ctrl+Enter
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadPreset = (preset: NotebookPreset) => {
    const nextCells = preset.cells.map((code, i) => ({ id: `cell-${Date.now()}-${i}`, code }));
    setActivePreset(preset.id);
    setCells(nextCells);
    evaluateAll(nextCells);
  };

  const updateCellCode = (id: string, code: string) => {
    setActivePreset('custom');
    setCells((prev) => prev.map((c) => (c.id === id ? { ...c, code } : c)));
  };

  const addCell = () => {
    const newId = `cell-${Date.now()}`;
    setCells((prev) => [...prev, { id: newId, code: 'g = simplify(df)' }]);
  };

  const removeCell = (id: string) => {
    if (cells.length <= 1) return;
    const next = cells.filter((c) => c.id !== id);
    setCells(next);
    evaluateAll(next);
  };

  const exportMarkdown = () => {
    const lines: string[] = [
      '# Mind Computational Worksheet Report',
      '',
      ...cells.flatMap((c, i) => {
        const r = results[c.id];
        return [
          `## In [${i + 1}]`,
          '```python',
          c.code,
          '```',
          r && r.status === 'ok' ? `$$\n${r.latex}\n$$` : r?.text ? `> ${r.text}` : '',
          '',
        ];
      }),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'mind-notebook-worksheet.md';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="topic-page" style={{ animation: 'fadeIn 0.25s ease' }}>
      <div className="topic-hero-banner" style={{ borderLeft: '4px solid #6366f1' }}>
        <div>
          <span className="topic-category-label" style={{ color: '#6366f1' }}>
            Chained Symbolic Kernel (SymPy + NumPy)
          </span>
          <h1 className="topic-title-main">Mind Multi-Cell Computational Notebook</h1>
          <p className="topic-subtitle-text">
            Define expressions in upper cells (`f = ...`), chain symbolic calculus (`diff`, `integrate`, `limit`, `solve`, `Matrix`) below, and render inline KaTeX &amp; interactive plots. Press Shift+Enter or Run All to propagate downstream.
          </p>
        </div>
        <div className="topic-header-actions" style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {NOTEBOOK_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`filter-pill ${activePreset === p.id ? 'active' : ''}`}
              onClick={() => loadPreset(p)}
            >
              {p.name}
            </button>
          ))}
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '10px' }}>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn-primary-sm"
            disabled={running}
            onClick={() => evaluateAll(cells)}
            style={{ background: '#6366f1', color: '#fff', border: 'none', padding: '8px 16px', borderRadius: '8px', fontWeight: 700, cursor: running ? 'wait' : 'pointer' }}
          >
            {running ? 'Running Chained Cells...' : '▶ Run All Cells (Chain Downstream)'}
          </button>
          <button type="button" className="btn-secondary-sm" onClick={addCell}>
            + Add Worksheet Cell
          </button>
          <button type="button" className="btn-secondary-sm" onClick={exportMarkdown}>
            Export LaTeX / Markdown
          </button>
        </div>
        <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
          Supported: `diff`, `integrate`, `limit`, `series`, `solve`, `simplify`, `expand`, `factor`, `Matrix`, `det`, `N`, `sum_expr`, `plot(f1, f2, (x, min, max))`
        </span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {cells.map((cell, idx) => {
          const res = results[cell.id];
          return (
            <div key={cell.id} className="pod-card" style={{ padding: '14px 16px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                <code style={{ color: '#6366f1', fontWeight: 700, fontSize: '0.86rem' }}>In [{idx + 1}]:</code>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <button type="button" className="btn-secondary-sm" onClick={() => evaluateAll(cells)}>Run Cascade</button>
                  {cells.length > 1 && (
                    <button type="button" className="btn-secondary-sm" onClick={() => removeCell(cell.id)}>Delete</button>
                  )}
                </div>
              </div>

              <textarea
                value={cell.code}
                rows={Math.max(1, cell.code.split('\n').length)}
                onChange={(e) => updateCellCode(cell.id, e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && (e.shiftKey || e.ctrlKey || e.metaKey)) {
                    e.preventDefault();
                    evaluateAll(cells);
                  }
                }}
                style={{
                  width: '100%',
                  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                  fontSize: '0.9rem',
                  padding: '8px 10px',
                  borderRadius: '8px',
                  border: '1px solid var(--border)',
                  background: darkMode ? '#090d16' : '#f8fafc',
                  color: 'var(--text-primary)',
                  resize: 'vertical',
                }}
              />

              {res && res.status !== 'empty' && (
                <div style={{ marginTop: '10px', paddingTop: '10px', borderTop: '1px solid var(--border)' }}>
                  {res.status === 'error' ? (
                    <div style={{ color: '#ef4444', fontSize: '0.85rem', fontFamily: 'monospace' }}>
                      Error: {res.text}
                    </div>
                  ) : (
                    <>
                      <div style={{ display: 'flex', alignItems: 'baseline', gap: '10px', flexWrap: 'wrap' }}>
                        <code style={{ color: '#10b981', fontWeight: 700, fontSize: '0.84rem' }}>Out [{idx + 1}]:</code>
                        <div style={{ overflowX: 'auto' }}>
                          <MathText latex={res.latex} displayMode />
                        </div>
                      </div>
                      {res.plot_traces && res.plot_traces.length > 0 && (
                        <div style={{ marginTop: '8px' }}>
                          <PlotlyChart
                            pod={{
                              id: `nb-plot-${cell.id}`,
                              title: `Out [${idx + 1}] Plot`,
                              type: 'plotly',
                              plot_kind: '2d',
                              data: res.plot_traces,
                              layout: {
                                height: 270,
                                margin: { l: 46, r: 18, t: 18, b: 36 },
                              },
                            }}
                            darkMode={darkMode}
                          />
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
};
