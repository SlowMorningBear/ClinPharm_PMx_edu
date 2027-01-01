import { PlotMath } from './PlotMath';
import { useText } from '../i18n';
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import type { CompetencyDimension } from '@web/utils/learningProfile';

export default function CompetencyRadarChart({ dimensions }: { dimensions: CompetencyDimension[] }) {
  const t = useText();
  return (
    <div className="mx-auto mt-2 max-w-4xl">
    <div role="img" aria-label={t("六维练习雷达图，分数见上方摘要", "Radar chart of six skills. Scores appear in the summary above.")} className="h-60 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <RadarChart cx="50%" cy="50%" outerRadius="62%" data={dimensions}>
          <PolarGrid stroke="var(--md-on-surface-muted)" strokeOpacity={0.5} />
          <PolarAngleAxis dataKey="shortLabelZh" tick={{ fill: 'var(--md-on-surface-variant)', fontSize: 11 }} />
          <PolarRadiusAxis angle={30} domain={[0, 100]} tick={{ fill: 'var(--md-on-surface-variant)', fontSize: 10 }} />
          <Radar
            name={t("练习分", "Practice score")}
            dataKey="score"
            stroke="var(--md-primary)"
            fill="#1a73e8"
            fillOpacity={0.22}
            strokeWidth={2}
          />
          <Tooltip
            formatter={(v: number) => [`${v} / 100`, t('综合练习分', "Practice score")]}
          />
        </RadarChart>
      </ResponsiveContainer>
    </div>
    <PlotMath model="progress" rows={[
      { latex: String.raw`S=\min(100,\operatorname{round}(50c+50d)+b)`,
        note: t('前五维中，c 是完成案例的比例，d 是已尝试的主决策与小题中最优选择的比例，无记录时取 0。仅 PMx 建模加分 b，按工坊完成比例乘以 25 后四舍五入，最多加 25 分。', 'For the first five skills, c is the fraction of cases completed and d the fraction of attempted decisions and mini-questions with optimal answers. Empty fractions count as zero. Only PMx modeling adds b, the workshop completion fraction times 25, rounded and capped at 25.') },
      { latex: String.raw`S_{\rm campaign}=\min(100,\operatorname{round}(0.75H+25\min(1,K/4)))`,
        note: t('在最近保留的 30 局中取最高分 H 和不同药物类型数 K，未完成过模拟盘则为 0。', 'H is the highest score and K the number of distinct drug types in up to 30 retained runs. The score is zero until a run is completed.') },
    ]} example={dimensions.map(d => `${d.shortLabelZh} ${d.score}`).join(' · ')}
      scope={t('这是个人练习记录的汇总，不能据此认定临床能力。', 'These are practice summaries and do not establish clinical competence.')} />
    </div>
  );
}
