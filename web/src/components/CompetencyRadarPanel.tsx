import React, { useMemo, useRef, useState } from 'react';
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  Download,
  Target,
  Upload,
} from 'lucide-react';
import { CASE_SUMMARIES, LIBRARY_COUNTS } from '@web/data/libraryMeta';
import type { TrackId } from '@web/data/curriculumTracks';
import {
  computeCompetencyRadar,
  exportLearningProfileJson,
  getDecisionStats,
  getWrongDecisionItems,
  importLearningProfileJson,
  type LearningProfile,
} from '@web/utils/learningProfile';

interface CompetencyRadarPanelProps {
  profile: LearningProfile;
  onImportProfile: (next: LearningProfile) => void;
  onOpenCase: (caseId: string, act?: number) => void;
  onOpenTrack: (trackId: TrackId) => void;
  onLaunchCampaign: () => void;
}

export const CompetencyRadarPanel: React.FC<CompetencyRadarPanelProps> = ({
  profile,
  onImportProfile,
  onOpenCase,
  onOpenTrack,
  onLaunchCampaign,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importFeedback, setImportFeedback] = useState<string | null>(null);

  const dimensions = useMemo(
    () => computeCompetencyRadar(profile, CASE_SUMMARIES),
    [profile]
  );
  const decisionStats = useMemo(() => getDecisionStats(profile), [profile]);
  const wrongItems = useMemo(
    () => getWrongDecisionItems(profile, CASE_SUMMARIES),
    [profile]
  );

  // Recommend lowest-scoring dimension as priority focus
  const focusDim = useMemo(() => {
    const sorted = [...dimensions].sort((a, b) => a.score - b.score);
    return sorted[0];
  }, [dimensions]);

  const totalDecisionPool = LIBRARY_COUNTS.cases * 5; // main + 4 cascading mini-decisions per case

  const handleExport = () => {
    const json = exportLearningProfileJson(profile);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pmx_edu_learning_profile_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = importLearningProfileJson(String(reader.result ?? ''));
      if (parsed) {
        onImportProfile(parsed);
        setImportFeedback(
          `已成功导入学习档案（${parsed.completedCaseIds.length} 课已掌握，${Object.keys(parsed.caseDecisions).length} 课作答记录）。`
        );
      } else {
        setImportFeedback('导入失败：JSON 格式与 PMx_edu 学习档案结构不匹配。');
      }
      setTimeout(() => setImportFeedback(null), 4000);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <section
      aria-label="个人能力雷达与错题复盘"
      className="rounded-[24px] border border-[#dadce0] bg-white p-6 shadow-m3-1"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e8eaed] pb-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1967d2]">
            <Award className="h-4 w-4" />
            Personal Competency Profile & Adaptive Remediation
          </div>
          <h2 className="mt-0.5 font-display text-lg font-semibold text-[#1f1f1f]">
            临床药理 / PMx 六维能力雷达与盲审错题本
          </h2>
          <p className="mt-0.5 text-xs text-[#5f6368]">
            自动持久化 {totalDecisionPool} 轮盲审决策记录、首答最优率、PMx 排错工坊通关进度（{(profile.completedClinicIds ?? []).length}/12）与模拟盘战绩；支持 JSON 跨设备导出/导入学习档案。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#dadce0] bg-white px-3.5 py-1.5 text-xs font-medium text-[#444746] transition hover:bg-[#f0f4f9]"
          >
            <Download className="h-3.5 w-3.5" />
            导出档案 JSON
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#dadce0] bg-white px-3.5 py-1.5 text-xs font-medium text-[#444746] transition hover:bg-[#f0f4f9]"
          >
            <Upload className="h-3.5 w-3.5" />
            导入档案
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={handleImportFile}
            className="hidden"
          />
        </div>
      </div>

      {importFeedback && (
        <div className="mt-3 rounded-xl border border-[#a8c7fa] bg-[#e8f0fe] px-3.5 py-2 text-xs font-medium text-[#1967d2]">
          {importFeedback}
        </div>
      )}

      <div className="mt-5 grid gap-6 lg:grid-cols-12">
        {/* Left: 6-Dimension Radar Chart */}
        <div className="rounded-2xl border border-[#e8eaed] bg-[#f8f9fa] p-4 lg:col-span-5">
          <div className="mb-2 flex items-center justify-between text-xs">
            <span className="font-semibold text-[#1f1f1f]">六维实战能力图谱 (0–100)</span>
            <span className="font-mono text-[11px] text-[#5f6368]">
              盲审决策 {decisionStats.totalAttempted}/{totalDecisionPool}
            </span>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart cx="50%" cy="50%" outerRadius="72%" data={dimensions}>
                <PolarGrid stroke="#dadce0" />
                <PolarAngleAxis dataKey="shortLabelZh" tick={{ fill: '#444746', fontSize: 11 }} />
                <PolarRadiusAxis angle={30} domain={[0, 100]} tick={{ fill: '#5f6368', fontSize: 10 }} />
                <Radar
                  name="掌握度"
                  dataKey="score"
                  stroke="#1a73e8"
                  fill="#1a73e8"
                  fillOpacity={0.22}
                  strokeWidth={2}
                />
                <Tooltip
                  formatter={(v: number) => [`${v} / 100`, '综合掌握度']}
                />
              </RadarChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-2 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl border border-[#dadce0] bg-white p-2">
              <div className="text-[10px] text-[#5f6368]">首次盲审最优率</div>
              <div className="mt-0.5 font-mono text-sm font-bold text-[#137333]">
                {decisionStats.totalAttempted > 0 ? `${decisionStats.firstAttemptAccuracyPct}%` : '—'}
              </div>
            </div>
            <div className="rounded-xl border border-[#dadce0] bg-white p-2">
              <div className="text-[10px] text-[#5f6368]">当前正确率</div>
              <div className="mt-0.5 font-mono text-sm font-bold text-[#1967d2]">
                {decisionStats.totalAttempted > 0 ? `${decisionStats.accuracyPct}%` : '—'}
              </div>
            </div>
            <div className="rounded-xl border border-[#dadce0] bg-white p-2">
              <div className="text-[10px] text-[#5f6368]">模拟盘完赛</div>
              <div className="mt-0.5 font-mono text-sm font-bold text-[#7627bb]">
                {profile.campaignRuns.length} 局
              </div>
            </div>
          </div>
        </div>

        {/* Right: Adaptive Focus Recommendation + Wrong Decision Notebook */}
        <div className="flex flex-col justify-between gap-4 lg:col-span-7">
          {/* Adaptive Priority Focus */}
          <div className="rounded-2xl border border-[#a8c7fa] bg-[#f0f4f9] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1967d2]">
                <Target className="h-4 w-4" />
                薄弱维度定向突破建议：{focusDim.labelZh}（当前 {focusDim.score}/100）
              </div>
              {focusDim.recommendedTrackId ? (
                <button
                  type="button"
                  onClick={() => onOpenTrack(focusDim.recommendedTrackId!)}
                  className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-[11px] font-medium text-[#1967d2] ring-1 ring-[#dadce0] hover:bg-[#e8f0fe]"
                >
                  进入对应路线 <ArrowRight className="h-3 w-3" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onLaunchCampaign}
                  className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-[11px] font-medium text-[#1967d2] ring-1 ring-[#dadce0] hover:bg-[#e8f0fe]"
                >
                  开启模拟盘实战 <ArrowRight className="h-3 w-3" />
                </button>
              )}
            </div>

            {focusDim.recommendedCaseIds.length > 0 ? (
              <div className="mt-3 flex flex-wrap gap-2">
                {focusDim.recommendedCaseIds.map((cid) => {
                  const summary = CASE_SUMMARIES.find((c) => c.id === cid);
                  return (
                    <button
                      key={cid}
                      type="button"
                      onClick={() => onOpenCase(cid, 1)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#dadce0] bg-white px-3 py-1.5 text-left text-xs transition hover:border-[#1a73e8] hover:bg-[#e8f0fe]/40"
                    >
                      <span className="font-mono font-bold text-[#1967d2]">{cid}</span>
                      <span className="max-w-[200px] truncate text-[#444746]">
                        {summary?.titleZh ?? cid}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="mt-2 text-xs text-[#444746]">
                建议在 Campaign War Room 中尝试不同模态竞品（如 CD3_TCE、GALNAC_SIRNA、RADIOLIGAND）并锁定终局战报以点亮第 6 维实战雷达。
              </p>
            )}
          </div>

          {/* Wrong-Answer Review Notebook + Recent War Room Runs */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-[#e8eaed] bg-white p-4">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1f1f1f]">
                  <AlertTriangle className="h-3.5 w-3.5 text-[#b06000]" />
                  盲审待复盘错题 ({wrongItems.length})
                </span>
              </div>
              {wrongItems.length === 0 ? (
                <p className="mt-2.5 text-xs leading-relaxed text-[#5f6368]">
                  当前暂无待复盘错题。在任意案例 Act 2 提交主决策或 4 项级联微决策后，非最优选项将自动收录于此便于定向回看。
                </p>
              ) : (
                <div className="mt-2.5 max-h-36 space-y-1.5 overflow-y-auto pr-1">
                  {wrongItems.slice(0, 6).map((w, idx) => (
                    <button
                      key={`${w.caseId}_${w.scope}_${w.issueId ?? idx}`}
                      type="button"
                      onClick={() => onOpenCase(w.caseId, 2)}
                      className="flex w-full items-center justify-between gap-2 rounded-xl border border-[#f6d5a8] bg-[#fef7e0]/60 px-2.5 py-1.5 text-left text-[11px] transition hover:bg-[#fef7e0]"
                    >
                      <div className="min-w-0">
                        <span className="font-mono font-bold text-[#b06000]">{w.caseId}</span>{' '}
                        <span className="text-[#444746]">
                          {w.scope === 'MAIN' ? '主决策' : `议题 ${w.issueId}`}
                        </span>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          w.verdict === 'HIGH_RISK'
                            ? 'bg-[#fce8e6] text-[#c5221f]'
                            : 'bg-[#fef7e0] text-[#b06000]'
                        }`}
                      >
                        {w.verdict === 'HIGH_RISK' ? '高风险' : '次优'}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-[#e8eaed] bg-white p-4">
              <div className="text-xs font-semibold text-[#1f1f1f]">
                最近模拟盘战绩 ({profile.campaignRuns.length})
              </div>
              {profile.campaignRuns.length === 0 ? (
                <p className="mt-2.5 text-xs leading-relaxed text-[#5f6368]">
                  完成任意一局 Campaign War Room 终局评审后，将在此自动记录评分等级、原型、PMR 数与随机种子。
                </p>
              ) : (
                <div className="mt-2.5 max-h-36 space-y-1.5 overflow-y-auto pr-1">
                  {profile.campaignRuns.slice(0, 5).map((run) => (
                    <div
                      key={run.id}
                      className="flex items-center justify-between rounded-xl border border-[#e8eaed] bg-[#f8f9fa] px-2.5 py-1.5 text-[11px]"
                    >
                      <div className="min-w-0 truncate">
                        <span className="font-mono font-semibold text-[#1f1f1f]">{run.codeName}</span>
                        <span className="ml-1.5 text-[#5f6368]">Seed {run.seed}</span>
                      </div>
                      <span className="shrink-0 font-mono font-bold text-[#1967d2]">
                        {run.letterGrade} · {run.overallScore}分
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
