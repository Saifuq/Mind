import React from 'react';

interface MathKeyboardProps {
  onInsert: (snippet: string) => void;
  onClear: () => void;
}

const KEYS: { label: string; insert: string; title: string }[] = [
  { label: 'x²', insert: '^2', title: 'Square' },
  { label: 'xⁿ', insert: '^', title: 'Exponent' },
  { label: '√', insert: 'sqrt()', title: 'Square root' },
  { label: 'a/b', insert: '()/()', title: 'Fraction' },
  { label: '∫', insert: 'integrate  from 0 to pi', title: 'Definite Integral' },
  { label: 'd/dx', insert: 'd/dx ', title: 'Derivative' },
  { label: '∑', insert: 'sum  for n=1 to oo', title: 'Summation' },
  { label: 'lim', insert: 'limit  as x -> 0', title: 'Limit' },
  { label: 'π', insert: 'pi', title: 'Pi' },
  { label: 'eˣ', insert: 'exp()', title: 'Exponential' },
  { label: 'θ', insert: 'theta', title: 'Theta' },
  { label: '∞', insert: 'oo', title: 'Infinity' },
  { label: '→', insert: ' -> ', title: 'Arrow (limits / reactions)' },
  { label: 'Matrix', insert: 'det [[1, 2], [3, 4]]', title: '2×2 Matrix template' },
  { label: '3D Plot', insert: 'plot3d sin(x)*cos(y)', title: '3D Surface template' },
  { label: 'Polar', insert: 'polar 1 + cos(theta)', title: 'Polar Curve template' },
];

export const MathKeyboard: React.FC<MathKeyboardProps> = ({ onInsert, onClear }) => {
  return (
    <div className="math-keyboard" role="toolbar" aria-label="Mathematical Symbol Input Palette">
      <div className="math-keyboard-keys">
        {KEYS.map((k) => (
          <button
            key={k.label}
            type="button"
            className="mk-btn"
            title={k.title}
            onClick={() => onInsert(k.insert)}
          >
            {k.label}
          </button>
        ))}
        <button
          type="button"
          className="mk-btn mk-clear"
          onClick={onClear}
          title="Clear input"
        >
          Clear
        </button>
      </div>
    </div>
  );
};
