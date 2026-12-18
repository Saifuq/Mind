import React from 'react';
import katex from 'katex';

interface MathTextProps {
  latex?: string;
  text?: string;
  displayMode?: boolean;
  className?: string;
}

export const MathText: React.FC<MathTextProps> = ({
  latex,
  text,
  displayMode = false,
  className = '',
}) => {
  if (latex) {
    try {
      const html = katex.renderToString(latex, {
        displayMode,
        throwOnError: false,
        strict: false,
      });
      return (
        <span
          className={`katex-wrap ${displayMode ? 'katex-display-wrap' : ''} ${className}`}
          dangerouslySetInnerHTML={{ __html: html }}
        />
      );
    } catch {
      return <span className={className}>{latex}</span>;
    }
  }

  if (!text) return null;

  // Support inline $$...$$ tokens inside table cells
  if (text.includes('$$')) {
    const parts = text.split(/(\$\$[^$]+\$\$)/g);
    return (
      <span className={className}>
        {parts.map((part, idx) => {
          if (part.startsWith('$$') && part.endsWith('$$') && part.length > 4) {
            const inner = part.slice(2, -2);
            try {
              const html = katex.renderToString(inner, {
                displayMode: false,
                throwOnError: false,
                strict: false,
              });
              return <span key={idx} dangerouslySetInnerHTML={{ __html: html }} />;
            } catch {
              return <span key={idx}>{inner}</span>;
            }
          }
          return <React.Fragment key={idx}>{part}</React.Fragment>;
        })}
      </span>
    );
  }

  return <span className={className}>{text}</span>;
};
