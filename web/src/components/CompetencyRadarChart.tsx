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
    <div role="img" aria-label={t("六维练习雷达图，分数见上方摘要", "Radar chart of six skills. Scores appear in the summary above.")} className="h-60 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <RadarChart cx="50%" cy="50%" outerRadius="62%" data={dimensions}>
          <PolarGrid stroke="#dadce0" />
          <PolarAngleAxis dataKey="shortLabelZh" tick={{ fill: '#444746', fontSize: 11 }} />
          <PolarRadiusAxis angle={30} domain={[0, 100]} tick={{ fill: '#5f6368', fontSize: 10 }} />
          <Radar
            name={t("练习分", "Practice score")}
            dataKey="score"
            stroke="#1a73e8"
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
  );
}
