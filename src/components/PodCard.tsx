import React, { useState } from 'react';
import { Bookmark, Check, ChevronDown, ChevronUp, Copy, ListChecks } from 'lucide-react';
import { AccentKey, Pod } from '../types';
import { MathText } from './MathText';
import { PlotlyChart } from './PlotlyChart';
import { WorldAtlasMap } from './WorldAtlasMap';
import { BohrDiagram, PeriodicTableGrid } from './PeriodicTablePod';

interface PodCardProps {
  pod: Pod;
  accent: AccentKey;
  query: string;
  domain: string;
  darkMode: boolean;
  isPinned: boolean;
  onPin: (pod: Pod) => void;
  onRunQuery: (q: string) => void;
}

export const PodCard: React.FC<PodCardProps> = ({
  pod,
  accent,
  darkMode,
  isPinned,
  onPin,
  onRunQuery,
}) => {
  const [copied, setCopied] = useState<'text' | 'latex' | null>(null);
  const [stepsOpen, setStepsOpen] = useState<boolean>(true);
  const [showFullPrecision, setShowFullPrecision] = useState<boolean>(false);

  const handleCopy = (kind: 'text' | 'latex') => {
    const val = kind === 'latex' ? (pod.latex || pod.primary || '') : (pod.precision_value || pod.primary || '');
    if (!val) return;
    navigator.clipboard.writeText(val).catch(() => {});
    setCopied(kind);
    window.setTimeout(() => setCopied(null), 1600);
  };

  return (
    <article className={`pod-card accent-border-${accent}`}>
      <header className="pod-header">
        <div className="pod-title-row">
          {pod.type === 'steps' && <ListChecks size={16} className="pod-icon" />}
          <h3 className="pod-title">{pod.title}</h3>
        </div>
        <div className="pod-actions">
          {pod.latex && (
            <button
              type="button"
              className="pod-action-btn"
              onClick={() => handleCopy('latex')}
              title="Copy LaTeX expression"
            >
              {copied === 'latex' ? <Check size={13} /> : <Copy size={13} />}
              <span>{copied === 'latex' ? 'LaTeX Copied' : 'LaTeX'}</span>
            </button>
          )}
          {(pod.primary || pod.precision_value) && (
            <button
              type="button"
              className="pod-action-btn"
              onClick={() => handleCopy('text')}
              title="Copy plain value"
            >
              {copied === 'text' ? <Check size={13} /> : <Copy size={13} />}
              <span>{copied === 'text' ? 'Copied' : 'Copy'}</span>
            </button>
          )}
          {pod.type === 'result' && (
            <button
              type="button"
              className={`pod-action-btn ${isPinned ? 'pinned' : ''}`}
              onClick={() => onPin(pod)}
              title="Pin to Study & Research Notebook"
            >
              <Bookmark size={13} />
              <span>{isPinned ? 'Pinned' : 'Pin'}</span>
            </button>
          )}
          {pod.type === 'steps' && (
            <button
              type="button"
              className="pod-action-btn"
              onClick={() => setStepsOpen((o) => !o)}
            >
              {stepsOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              <span>{stepsOpen ? 'Hide' : 'Show'}</span>
            </button>
          )}
        </div>
      </header>

      <div className="pod-body">
        {pod.type === 'result' && (
          <div className="result-pod">
            {pod.latex && (
              <div className="result-latex">
                <MathText latex={pod.latex} displayMode />
              </div>
            )}
            {pod.primary && <div className="result-primary">{pod.primary}</div>}
            {pod.subtitle && <div className="result-subtitle">{pod.subtitle}</div>}
            {pod.precision_value && (
              <div className="precision-box">
                <button
                  type="button"
                  className="precision-toggle"
                  onClick={() => setShowFullPrecision((v) => !v)}
                >
                  {showFullPrecision ? 'Hide High-Precision Digits' : 'More Digits (Arbitrary Precision)'}
                </button>
                {showFullPrecision && (
                  <div className="precision-digits mono">{pod.precision_value}</div>
                )}
              </div>
            )}
          </div>
        )}

        {pod.type === 'steps' && stepsOpen && pod.steps && (
          <ol className="steps-timeline">
            {pod.steps.map((step, idx) => (
              <li key={idx} className="step-item">
                <span className="step-index">{idx + 1}</span>
                <span className="step-text">{step}</span>
              </li>
            ))}
          </ol>
        )}

        {pod.type === 'table' && pod.headers && pod.rows && (
          <div className="table-scroll">
            <table className="mind-table">
              <thead>
                <tr>
                  {pod.headers.map((h) => (
                    <th key={h}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {pod.rows.map((row, rIdx) => (
                  <tr key={rIdx}>
                    {row.map((cell, cIdx) => (
                      <td key={cIdx}>
                        <MathText text={cell} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {pod.type === 'plotly' && <PlotlyChart pod={pod} darkMode={darkMode} />}

        {pod.type === 'map' && (
          <WorldAtlasMap pod={pod} darkMode={darkMode} onSelectCountry={onRunQuery} />
        )}

        {pod.type === 'element' && pod.element && <BohrDiagram element={pod.element} />}

        {pod.type === 'periodic_table' && pod.elements && (
          <PeriodicTableGrid elements={pod.elements} onSelectElement={onRunQuery} />
        )}
      </div>
    </article>
  );
};
