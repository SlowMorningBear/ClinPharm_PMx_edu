import { lazy, Suspense, useState } from 'react';
import { useText } from '@web/i18n';
import type { SimulatorType } from '@library/schema/schemas';

// The chart remains usable even before the optional equation typesetter loads.
const Formula = lazy(() => import('./MathFormula').then(({ PlotEquation }) => ({ default: PlotEquation })));
type PlotId = SimulatorType | 'clinic' | 'progress' | 'campaign-scaling' | 'campaign-exposure'
  | 'campaign-planning' | 'campaign-diagnostics' | 'campaign-dose';

export interface PlotMathProps {
  model: PlotId;
  rows: readonly { latex: string; note: string }[];
  scope: string;
  example: string;
}

export function PlotMath({ model, rows, scope, example }: PlotMathProps) {
  const t = useText();
  const [expanded, setExpanded] = useState(false);
  return (
    <details data-plot-math={model} onToggle={event => setExpanded(event.currentTarget.open)}
      className="my-2 min-w-0 max-w-full rounded-xl border border-[#dadce0] bg-white text-left text-sm font-normal normal-case leading-relaxed tracking-normal text-slate-700 [overflow-wrap:anywhere]">
      <summary className="cursor-pointer px-2 py-2.5 font-semibold sm:px-3 text-[#1967d2]">
        {t('公式与适用范围', 'Formulas and assumptions')}
      </summary>
      {expanded && (
        <div className="min-w-0 space-y-3 border-t border-[#e8eaed] px-3 py-3">
          <p data-plot-example className="rounded-lg bg-[#e8f0fe] px-3 py-2 text-[#174ea6]">{example}</p>
          {rows.map(({ latex, note }, i) => (
            <div key={i} data-plot-equation className="min-w-0">
              <Suspense fallback={<code className="text-xs">{latex}</code>}>
                <Formula latex={latex} hint={t('左右滚动查看完整公式', 'Scroll sideways for the full equation')} />
              </Suspense>
              <p>{note}</p>
            </div>
          ))}
          <p className="border-t border-[#e8eaed] pt-2"><strong>{t('如何解读', 'Interpretation')}</strong> · {scope}</p>
        </div>
      )}
    </details>
  );
}
