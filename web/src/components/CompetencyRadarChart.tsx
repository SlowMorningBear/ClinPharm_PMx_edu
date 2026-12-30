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
  return (
    <div role="img" aria-label="六维练习雷达图，分数见上方摘要" className="h-60 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <RadarChart cx="50%" cy="50%" outerRadius="62%" data={dimensions}>
          <PolarGrid stroke="#dadce0" />
          <PolarAngleAxis dataKey="shortLabelZh" tick={{ fill: '#444746', fontSize: 11 }} />
          <PolarRadiusAxis angle={30} domain={[0, 100]} tick={{ fill: '#5f6368', fontSize: 10 }} />
          <Radar
            name="练习分"
            dataKey="score"
            stroke="#1a73e8"
            fill="#1a73e8"
            fillOpacity={0.22}
            strokeWidth={2}
          />
          <Tooltip
            formatter={(v: number) => [`${v} / 100`, '综合练习分']}
          />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
}
