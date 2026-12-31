import React, { useMemo } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';

interface MathFormulaProps {
  latex: string;
  displayMode?: boolean;
  className?: string;
}

export const MathFormula: React.FC<MathFormulaProps> = ({
  latex,
  displayMode = true,
  className = '',
}) => {
  const html = useMemo(() => {
    try {
      return katex.renderToString(latex, {
        displayMode, throwOnError: true, strict: false, trust: false,
      });
    } catch {
      return null;
    }
  }, [latex, displayMode]);

  if (html === null) return <span>{latex}</span>;
  const Element = displayMode ? 'div' : 'span';
  const layout = displayMode ? 'overflow-x-auto' : 'inline-block max-w-full overflow-x-auto align-middle';
  return <Element className={`${layout} ${className}`} dangerouslySetInnerHTML={{ __html: html }} />;
};

// The lesson bank mixes unmarked TeX with Chinese prose. Keep Chinese inside
// \text{...} in the formula, and leave surrounding words and punctuation alone.
const runs = /((?:\\text\{[^{}]*\}|[^\p{Script=Han}，。！？：、；（）“”《》【】\r\n])+)/gu;
export function FormulaText({ text }: { text: string }) {
  return <>{text.split(runs).map((part, i) => {
    if (!/\\|[_^]\{/.test(part)) {
      if (!/[_^]/.test(part)) return part;
      // Preserve plain-text units and keep each index or power together.
      return <React.Fragment key={i}>
        {part.split(/(_[A-Za-z0-9]+(?:,[a-z0-9]+)?|\^(?:\([^()]+\)|[−-]?\d+(?:\.\d+)?|[A-Za-zα-ω]))/).map((piece, j) => {
          if (j % 2 === 0) return piece;
          const Tag = piece[0] === '_' ? 'sub' : 'sup';
          return <Tag key={j}>{piece.slice(1)}</Tag>;
        })}
      </React.Fragment>;
    }
    return <React.Fragment key={i}>
      {part.match(/^\s*/)?.[0]}
      <MathFormula latex={part.trim()} displayMode={false} />
      {part.match(/\s*$/)?.[0]}
    </React.Fragment>;
  })}</>;
}
