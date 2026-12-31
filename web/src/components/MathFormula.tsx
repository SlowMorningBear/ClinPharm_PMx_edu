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
      if (!part.includes('_')) return part;
      // Plain labels such as k_inact and F_g,0 use the entire suffix as an index.
      return <React.Fragment key={i}>
        {part.split(/_([A-Za-z0-9]+(?:,[a-z0-9]+)?)/).map((piece, j) =>
          j % 2 ? <sub key={j}>{piece}</sub> : piece)}
      </React.Fragment>;
    }
    return <React.Fragment key={i}>
      {part.match(/^\s*/)?.[0]}
      <MathFormula latex={part.trim()} displayMode={false} />
      {part.match(/\s*$/)?.[0]}
    </React.Fragment>;
  })}</>;
}
