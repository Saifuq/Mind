import React from 'react';
import { ElementRecord } from '../types';

export const BohrDiagram: React.FC<{ element: ElementRecord }> = ({ element }) => {
  const size = 210;
  const cx = size / 2;
  const cy = size / 2;
  const maxR = 86;
  const shellCount = element.shells.length;

  return (
    <div className="bohr-card">
      <svg viewBox={`0 0 ${size} ${size}`} className="bohr-svg" aria-label={`Bohr model of ${element.name}`}>
        <circle cx={cx} cy={cy} r={16} fill="#059669" />
        <text x={cx} y={cy + 4} textAnchor="middle" fill="#ffffff" fontSize={11} fontWeight={700}>
          {element.symbol}
        </text>
        {element.shells.map((electrons, sIdx) => {
          const r = 28 + ((maxR - 28) * (sIdx + 1)) / Math.max(1, shellCount);
          return (
            <g key={sIdx}>
              <circle
                cx={cx}
                cy={cy}
                r={r}
                fill="none"
                stroke="currentColor"
                strokeOpacity={0.22}
                strokeWidth={1.2}
                strokeDasharray="3 2"
              />
              {Array.from({ length: electrons }).map((_, eIdx) => {
                const angle = (2 * Math.PI * eIdx) / electrons - Math.PI / 2;
                const ex = cx + r * Math.cos(angle);
                const ey = cy + r * Math.sin(angle);
                return (
                  <circle
                    key={eIdx}
                    cx={ex}
                    cy={ey}
                    r={3.2}
                    fill="#10b981"
                    stroke="#ffffff"
                    strokeWidth={0.8}
                  />
                );
              })}
            </g>
          );
        })}
      </svg>
      <div className="bohr-meta">
        <div className="bohr-badge">{element.category}</div>
        <div className="bohr-shells">Shells: {element.shells.join(' · ')}</div>
        <div className="bohr-config mono">{element.config}</div>
      </div>
    </div>
  );
};

interface PeriodicTableGridProps {
  elements: ElementRecord[];
  onSelectElement: (name: string) => void;
}

const CAT_COLOR: Record<string, string> = {
  'Alkali metal': '#ef4444',
  'Alkaline earth metal': '#f97316',
  'Transition metal': '#eab308',
  'Post-transition metal': '#10b981',
  'Metalloid': '#06b6d4',
  'Reactive nonmetal': '#3b82f6',
  'Noble gas': '#8b5cf6',
  'Lanthanide': '#ec4899',
  'Actinide': '#f43f5e',
};

export const PeriodicTableGrid: React.FC<PeriodicTableGridProps> = ({
  elements,
  onSelectElement,
}) => {
  const mainElements = elements.filter((e) => !(e.z >= 57 && e.z <= 71) && !(e.z >= 89 && e.z <= 103));
  const lanthanides = elements.filter((e) => e.z >= 57 && e.z <= 71);
  const actinides = elements.filter((e) => e.z >= 89 && e.z <= 103);

  return (
    <div className="ptable-scroll">
      <div className="ptable-grid">
        {mainElements.map((el) => (
          <button
            key={el.z}
            type="button"
            className="pt-cell"
            style={{
              gridColumn: el.group,
              gridRow: el.period,
              borderColor: CAT_COLOR[el.category] || '#94a3b8',
            }}
            onClick={() => onSelectElement(el.name)}
            title={`${el.name} (${el.symbol}) — Mass ${el.mass} u`}
          >
            <span className="pt-z">{el.z}</span>
            <span className="pt-sym">{el.symbol}</span>
            <span className="pt-name">{el.name}</span>
          </button>
        ))}

        {lanthanides.map((el, idx) => (
          <button
            key={el.z}
            type="button"
            className="pt-cell"
            style={{
              gridColumn: idx + 4,
              gridRow: 9,
              borderColor: CAT_COLOR[el.category] || '#ec4899',
            }}
            onClick={() => onSelectElement(el.name)}
            title={`${el.name} (${el.symbol}) — Mass ${el.mass} u`}
          >
            <span className="pt-z">{el.z}</span>
            <span className="pt-sym">{el.symbol}</span>
            <span className="pt-name">{el.name}</span>
          </button>
        ))}

        {actinides.map((el, idx) => (
          <button
            key={el.z}
            type="button"
            className="pt-cell"
            style={{
              gridColumn: idx + 4,
              gridRow: 10,
              borderColor: CAT_COLOR[el.category] || '#f43f5e',
            }}
            onClick={() => onSelectElement(el.name)}
            title={`${el.name} (${el.symbol}) — Mass ${el.mass} u`}
          >
            <span className="pt-z">{el.z}</span>
            <span className="pt-sym">{el.symbol}</span>
            <span className="pt-name">{el.name}</span>
          </button>
        ))}
      </div>
    </div>
  );
};
