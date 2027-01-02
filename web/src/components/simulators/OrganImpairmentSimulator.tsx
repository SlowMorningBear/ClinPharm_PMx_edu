import { PlotMath } from '../PlotMath';
import { useText } from '@web/i18n';
import { sliderDomains } from '@library/schema/sliderDomains';
import React, { useMemo, useState } from 'react';
import { useSimulatorPreset } from './SimulatorPresetContext';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { RotateCcw } from 'lucide-react';
import { evaluateOrganImpairmentLabeling } from '@web/engine/pkpdEngine';
import { Slider } from './TceMabelSudSimulator';

const DEFAULT_ORG = {
  standardDose_mg: 200,
  feRenal: 0.2,
  fuNormal: 0.05,
  fuImpaired: 0.08,
  safetyCeilingMultiplier: 2.0,
  efficacyFloorMultiplier: 0.65,
};

export const OrganImpairmentSimulator: React.FC = () => {
  const t = useText();
  const preset = useSimulatorPreset();
  const [inp, setInp] = useState(() => preset.merge(DEFAULT_ORG));
  const res = useMemo(() => evaluateOrganImpairmentLabeling(inp), [inp]);

  const labels = [
    t('参照（eGFR ≥90，肝功能正常）', 'Reference (eGFR ≥90, normal liver function)'),
    t('轻度肾损害（eGFR 60–89）', 'Mild renal impairment (eGFR 60–89)'),
    t('中度肾损害（eGFR 30–59）', 'Moderate renal impairment (eGFR 30–59)'),
    t('重度肾损害（eGFR 15–29）', 'Severe renal impairment (eGFR 15–29)'),
    t('中度肝损害（Child-Pugh B）', 'Moderate hepatic impairment (Child-Pugh B)'),
    t('重度肝损害（Child-Pugh C）', 'Severe hepatic impairment (Child-Pugh C)'),
  ];
  const codes = ['0', 'R₁', 'R₂', 'R₃', 'H₂', 'H₃'];
  const groups = res.rows.map((row, i) => ({ ...row, group: `${codes[i]} · ${labels[i]}` }));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
        <span className="text-xs font-semibold text-slate-600">
          {t('图中按原剂量计算，以功能正常者为参照。表中仅显示游离暴露比落在', 'The chart compares total and unbound AUC at the original dose with normal organ function as the reference. The table shows the highest dose level with unbound ratio between')} {inp.efficacyFloorMultiplier}{t('× 至', '× and')} {inp.safetyCeilingMultiplier}{t('×（含边界）的最大匹配档位。无匹配仅表示题设档位均在窗外，不能据此判定临床禁忌。', '× inclusive. If none qualifies, all simulated levels are outside the window. This does not establish a contraindication.')}
        </span>
        <button
          onClick={() => setInp(preset.merge(DEFAULT_ORG))}
          className="inline-flex shrink-0 items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          {t('重置', 'Reset')}
        </button>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:col-span-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            {t('清除路径、蛋白结合与安全窗参数', 'Clearance, binding and exposure limits')}
          </h4>
          <Slider
            label={t('肾脏原形排泄占比 fe,renal', 'Fraction excreted unchanged in urine')}
            value={inp.feRenal}
            {...sliderDomains.organ_impairment_label.feRenal}
            onChange={(v) => setInp((p) => ({ ...p, feRenal: v }))}
          />
          <Slider
            label={t('正常血浆游离分数 fu,normal', 'Normal plasma unbound fraction')}
            value={inp.fuNormal}
            {...sliderDomains.organ_impairment_label.fuNormal}
            onChange={(v) => setInp((p) => ({ ...p, fuNormal: v }))}
          />
          <Slider
            label={t('重度肝/肾损游离分数 fu,impaired', 'Unbound fraction (fu) in severe impairment')}
            value={inp.fuImpaired}
            {...sliderDomains.organ_impairment_label.fuImpaired}
            onChange={(v) => setInp((p) => ({ ...p, fuImpaired: v }))}
          />
          <Slider
            label={t('游离暴露安全上限 (vs 正常)', 'Unbound ceiling vs normal')}
            value={inp.safetyCeilingMultiplier}
            {...sliderDomains.organ_impairment_label.safetyCeilingMultiplier}
            onChange={(v) => setInp((p) => ({ ...p, safetyCeilingMultiplier: v }))}
          />
        </div>

        <div className="min-w-0 space-y-4 lg:col-span-8">
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="mb-2 text-xs font-semibold text-slate-700">
              {t('各特殊人群总暴露倍数 vs 游离暴露倍数（红虚线 = 安全上限', 'Total and unbound ratios by population (red dashed ceiling')} {inp.safetyCeilingMultiplier}×{t('）', ')')}
            </div>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={groups} margin={{ top: 10, right: 16, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="group" tick={{ fontSize: 10 }} interval={0}
                    tickFormatter={(group: string) => group.split(' · ')[0]} />
                  <YAxis width={32} fontSize={11} unit="×" />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <ReferenceLine y={inp.safetyCeilingMultiplier} ifOverflow="extendDomain" stroke="#e11d48" strokeDasharray="4 4" label={{ value: t('游离暴露比上限', 'Unbound upper limit'), fill: '#be123c', fontSize: 10 }} />
                  <Bar dataKey="totalAucRatio" name={t('总药物 AUC 比', 'Total AUC ratio')} fill="#94a3b8" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="unboundAucRatio" name={t('游离药物 AUC 比', 'Unbound AUC ratio')} fill="#006ec7" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <PlotMath
              model="organ_impairment_label"
              rows={[
                {
                  latex: String.raw`\begin{aligned}b&=f_{u,g}/f_{u,0},\quad q=f_{u,\rm severe}/f_{u,0}\\R_u&=\frac{1}{f_e r+(1-f_e)h}\\R_{\rm total}&=R_u/b\end{aligned}`,
                  note: t(`原剂量 ${inp.standardDose_mg} mg 下，以正常组为参照。fₑ 为肾排泄比例，r、h 分别为肾、肝对游离药物的清除率保留比例。b 为该组与正常组的游离分数之比。`, `At the original ${inp.standardDose_mg} mg dose, compare AUC with normal function. fₑ is the renal fraction, r and h are the fractions of renal and hepatic clearance of unbound drug retained, and b is the group-to-reference ratio of unbound fractions.`),
                },
                {
                  latex: String.raw`\begin{array}{cccc} &r&h&b\\0&1&1&1\\R_1&0.72&1&1.05\\R_2&0.45&0.95&1.15\\R_3&0.22&0.88&q\\H_2&1&0.50&1.30\\H_3&0.95&0.25&q\end{array}`,
                  note: t('按图中顺序，0 为正常组，R₁–R₃ 为轻、中、重度肾损害，H₂–H₃ 为中、重度肝损害。仅重度组使用输入的比值 q。', 'In chart order, 0 is normal, R₁–R₃ are mild through severe renal impairment and H₂–H₃ are moderate and severe hepatic impairment. Only severe groups use q.'),
                },
                {
                  latex: String.raw`R_{u,\rm adj}=R_u\frac{D}{D_0},\qquad L\le R_{u,\rm adj}\le U`,
                  note: t('D₀ 为原剂量。依次尝试原剂量及其 75%、50%、25%（减量档四舍五入至 mg），保留首个匹配档。eGFR 单位为 mL/min/1.73 m²。', 'D₀ is the original dose. Try D₀, then 75%, 50% and 25% rounded to the nearest mg. Keep the first match. eGFR is in mL/min/1.73 m².'),
                },
              ]}
              scope={t('假设肝提取率低、肾清除以滤过为主、生物利用度固定且动力学线性。单独升高游离分数会提高总清除率、降低总 AUC，游离 AUC 不变。高提取率或主动转运占主导时需另建模型。红线仅适用于调量前的游离 AUC 比。', 'Assume low hepatic extraction, renal filtration, fixed bioavailability and linear kinetics. Raising fu alone increases total clearance and lowers total AUC while unbound AUC stays constant. High extraction or dominant active transport requires a different model. The red line applies to unbound AUC before dose adjustment.')}
              example={t(`重度肾损害时，总 AUC 为正常组的 ${res.rows[3].totalAucRatio} 倍，游离 AUC 为 ${res.rows[3].unboundAucRatio} 倍，游离上限为 ${inp.safetyCeilingMultiplier} 倍。`, `With severe renal impairment, total AUC is ${res.rows[3].totalAucRatio}× normal and unbound AUC is ${res.rows[3].unboundAucRatio}× normal against a ceiling of ${inp.safetyCeilingMultiplier}×.`)}
            />
          </div>

          <div role="region" aria-label={t('各人群暴露比和模拟档位，可横向滚动', 'Exposure ratios and simulated levels by population, scroll horizontally')} tabIndex={0}
            className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="w-full min-w-[36rem] text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] text-slate-500">
                <tr>
                  <th className="px-3 py-2">{t('人群分组', 'Population')}</th>
                  <th className="px-3 py-2">{t('总药物 AUC 比', 'Total AUC ratio')}</th>
                  <th className="px-3 py-2">{t('游离药物 AUC 比', 'Unbound AUC ratio')}</th>
                  <th className="px-3 py-2">{t('模拟输入档位', 'Simulated level')}</th>
                  <th className="px-3 py-2">{t('缩放后游离暴露比', 'Dose-adjusted unbound AUC ratio')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {groups.map((r) => (
                  <tr key={r.group}>
                    <td className="px-3 py-2 font-medium text-slate-900">{r.group}</td>
                    <td className="px-3 py-2 font-mono text-slate-600">{r.totalAucRatio}×</td>
                    <td className="px-3 py-2 font-mono font-bold text-pharma-700">{r.unboundAucRatio}×</td>
                    <td className="px-3 py-2">
                      {r.uspiAction === 'NO_CHANGE' && (
                        <span className="rounded bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                          {t('原输入', 'Original input')} {r.recommendedDose_mg} mg
                        </span>
                      )}
                      {r.uspiAction === 'DOSE_REDUCE' && (
                        <span className="rounded bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                          {t('缩放至', 'Scale to')} {r.recommendedDose_mg} mg
                        </span>
                      )}
                      {r.uspiAction === 'AVOID_OR_CONTRAINDICATE' && (
                        <span className="rounded bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                          {t('无匹配档位', 'No match')}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2 font-mono text-slate-700">
                      {r.recommendedDose_mg > 0 ? `${r.adjustedUnboundRatio}×` : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
