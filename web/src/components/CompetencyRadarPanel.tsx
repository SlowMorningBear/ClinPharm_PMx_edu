import { RUN_LIMIT } from '@web/utils/profileCodec';
import { downloadProfile, profileChanges } from '@web/utils/profileStore';
import React, { useMemo, useRef, useState } from 'react';
import { PageBoundary, ResourceRecovery } from './ResourceRecovery';
import {
  AlertTriangle,
  ArrowRight,
  Download,
  Target,
  Upload,
} from 'lucide-react';
import { CASE_SUMMARIES, LIBRARY_COUNTS } from '@web/data/libraryMeta';
import type { TrackId } from '@web/data/curriculumTracks';
import {
  computeCompetencyRadar,
  getDecisionStats,
  getWrongDecisionItems,
  importLearningProfileJson,
  type LearningProfile,
} from '@web/utils/learningProfile';

const RadarChart = React.lazy(() => import('./CompetencyRadarChart').catch(() => ({
  default: () => <ResourceRecovery message="雷达图加载失败，仍可查看上方摘要。" />,
})));

function RadarDisclosure({ dimensions }: { dimensions: ReturnType<typeof computeCompetencyRadar> }) {
  const [expanded, setExpanded] = useState(false);
  const id = React.useId();
  return (
    <>
      <button
        type="button"
        className="mt-3 rounded-full bg-white px-3 py-2 text-xs font-semibold text-blue-800 ring-1 ring-blue-200"
        aria-expanded={expanded}
        aria-controls={id}
        onClick={() => setExpanded(open => !open)}
      >
        {expanded ? '收起雷达图' : '展开完整雷达图'}
      </button>
      <div id={id} hidden={!expanded}>
        {expanded && (
          <PageBoundary routeKey={id}>
            <React.Suspense fallback={<p role="status" className="my-3 text-xs">正在加载雷达图…</p>}>
              <RadarChart dimensions={dimensions} />
            </React.Suspense>
          </PageBoundary>
        )}
      </div>
    </>
  );
}

interface CompetencyRadarPanelProps {
  profile: LearningProfile;
  onImportProfile: (next: LearningProfile) => boolean;
  backup?: LearningProfile;
  unreadable?: 'corrupt' | 'protected';
  original?: string | null;
  onOpenCase: (caseId: string, act?: number, question?: string) => void;
  onOpenTrack: (trackId: TrackId) => void;
  onLaunchCampaign: () => void;
}

export const CompetencyRadarPanel: React.FC<CompetencyRadarPanelProps> = ({
  profile,
  onImportProfile,
  backup,
  unreadable,
  original,
  onOpenCase,
  onOpenTrack,
  onLaunchCampaign,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importFeedback, setImportFeedback] = useState<string | null>(null);

  const [incoming, setIncoming] = useState<LearningProfile | null>(null);
  const changes = useMemo(() => incoming && profileChanges(profile, incoming), [profile, incoming]);
  const reading = useRef(0);
  const dimensions = useMemo(
    () => computeCompetencyRadar(profile, CASE_SUMMARIES),
    [profile]
  );
  const decisionStats = useMemo(() => getDecisionStats(profile), [profile]);
  const wrongItems = useMemo(
    () => getWrongDecisionItems(profile, CASE_SUMMARIES),
    [profile]
  );

  const results = dimensions.filter(d => d.hasEvidence);
  const focusDim = [...results].sort((a, b) => a.score - b.score)[0] ?? dimensions[0];
  const totalDecisionPool = CASE_SUMMARIES.reduce((sum, c) => sum + 1 + c.issueCount, 0);

  const recovering = unreadable === 'corrupt';
  const preview = (parsed: LearningProfile | null) => {
    setIncoming(null);
    if (!parsed) {
      setImportFeedback('导入失败。请核对版本、题号、选项、成绩及战报格式。现有档案未变。');
      return;
    }
    const delta = profileChanges(profile, parsed);
    if (!recovering && !delta.added && !delta.removed && !delta.changed) {
      setImportFeedback('两份档案内容相同，未重复写入。');
      return;
    }
    setImportFeedback(null);
    setIncoming(parsed);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const ticket = ++reading.current;
    e.target.value = '';
    setIncoming(null);
    try {
      const raw = await file.text();
      if (ticket === reading.current) preview(importLearningProfileJson(raw));
    } catch {
      if (ticket === reading.current) setImportFeedback('无法读取文件，原档案未变。');
    }
  };

  return (
    <section
      aria-label="个人能力雷达与错题复盘"
      className="border-t border-[#dadce0] p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e8eaed] pb-4">
        <div>
          <h2 className="text-base font-semibold">我的练习档案</h2>
          <p className="mt-0.5 text-xs text-[#5f6368]">
            记录 {totalDecisionPool} 道决策题、工坊进度（{(profile.completedClinicIds ?? []).length}/{LIBRARY_COUNTS.clinic}）与模拟盘战绩。模拟盘统计和导出只取最近 {RUN_LIMIT} 局。首答率与雷达分数仅描述练习表现，不能据此认定已掌握新情境中的决策。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => downloadProfile(profile)}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#dadce0] bg-white px-3.5 py-1.5 text-xs font-medium text-[#444746] transition hover:bg-[#f0f4f9]"
          >
            <Download className="h-3.5 w-3.5" />
            导出档案 JSON
          </button>
          <button
            type="button"
            disabled={unreadable === 'protected'}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#dadce0] bg-white px-3.5 py-1.5 text-xs font-medium text-[#444746] transition hover:bg-[#f0f4f9]"
          >
            <Upload className="h-3.5 w-3.5" />
            导入档案
          </button>
          {original != null && (
            <button type="button" className="rounded-full border px-3 py-1.5 text-xs"
              onClick={() => downloadProfile(original)}>下载上次恢复前的原档案</button>
          )}
          {backup && unreadable !== 'protected' && (
            <button type="button" className="rounded-full border px-3 py-1.5 text-xs"
              onClick={() => { reading.current++; preview(backup); }}>恢复上次导入前的档案</button>
          )}
          <input
            aria-label="选择学习档案 JSON"
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={handleImportFile}
            className="hidden"
          />
        </div>
      </div>

      {incoming && changes && (
        <div role="region" aria-label="档案变更预览" className="mt-3 space-y-2 rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950">
          <p className="font-bold">将替换当前学习档案 · 新增 {changes.added} 项，移除 {changes.removed} 项，覆盖 {changes.changed} 项</p>
          <p>替换后共 {incoming.completedCaseIds.length} 课已完成，{getDecisionStats(incoming).lifetimeAttempted} 题已答，{incoming.campaignRuns.length} 局战报。{recovering
            ? '将保留最近一份损坏原文和现有导入备份。'
            : '仅在本设备保留一份导入前备份。'}</p>
          <p>旧版档案若只有首次对错记录，将保留该结果，无法补回原选项与作答时间。</p>
          <div className="flex flex-wrap gap-3">
            <button type="button" className="rounded-lg bg-amber-900 px-3 py-2 font-bold text-white" onClick={() => {
              if (onImportProfile(incoming)) {
                setImportFeedback(recovering ? '已恢复档案，损坏原文可下载。' : '已替换并保存。可从导入前的备份恢复。');
                setIncoming(null);
              } else setImportFeedback('未能保存新档案，原记录未替换。');
            }}>{recovering ? '确认恢复并替换损坏档案' : '备份并确认替换'}</button>
            <button type="button" onClick={() => setIncoming(null)}>取消导入</button>
          </div>
        </div>
      )}

      {importFeedback && (
        <div role="status" className="mt-3 rounded-xl border border-[#a8c7fa] bg-[#e8f0fe] px-3.5 py-2 text-xs font-medium text-[#1967d2]">
          {importFeedback}
        </div>
      )}

      <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: 6-Dimension Radar Chart */}
        <div className="rounded-2xl border border-[#e8eaed] bg-[#f8f9fa] p-4 lg:col-span-5">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-x-1 text-xs">
            <span className="font-semibold text-[#1f1f1f]">六维练习记录 (0–100)</span>
            <span className="font-mono text-[11px] text-[#5f6368]">
              当前题版 {decisionStats.totalAttempted}/{totalDecisionPool}
            </span>
          </div>
          {decisionStats.earlierFirstAttempts > 0 && <p className="mb-2 text-xs leading-relaxed text-slate-600">
            首答率包含 {decisionStats.earlierFirstAttempts} 道旧版首答。最近成绩、错题与雷达的作答部分只看当前题版。
          </p>}
          {decisionStats.outdated.length > 0 && <details className="rounded-lg bg-white p-2 text-xs">
            <summary className="cursor-pointer py-1 font-semibold text-blue-800">
              {decisionStats.outdated.length} 道题已更新，重新练习
            </summary>
            <div className="mt-1 flex max-h-44 flex-wrap gap-1 overflow-y-auto">
              {decisionStats.outdated.map(({ caseId, question }) => (
                <button key={caseId + question} className="min-h-10 rounded-lg px-2 text-blue-800 hover:bg-blue-50"
                  onClick={() => onOpenCase(caseId, 2, question)}>
                  {question === 'main' ? caseId + ' 主决策' : question}
                </button>
              ))}
            </div>
          </details>}
          <dl aria-label="六维练习摘要" className="mt-4 space-y-2 text-xs">
            {dimensions.map(d => (
              <div className="flex items-center justify-between gap-2" key={d.id}>
                <dt>{d.shortLabelZh}</dt>
                <dd className="font-mono text-slate-600">{d.hasEvidence ? d.score + ' / 100' : '暂无数据'}</dd>
              </div>
            ))}
          </dl>
          {results.length === dimensions.length ? (
            <RadarDisclosure dimensions={dimensions} />
          ) : (
            <p className="mt-2 text-[11px] text-slate-500">每个维度有练习记录后可展开完整雷达图。仅勾选完成的课程不计为作答。</p>
          )}

          <div className="mt-2 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl border border-[#dadce0] bg-white p-2">
              <div className="text-[10px] text-[#5f6368]">练习首答最优率</div>
              <div className="mt-0.5 font-mono text-sm font-bold text-[#137333]">
                {decisionStats.lifetimeAttempted > 0 ? `${decisionStats.firstAttemptAccuracyPct}%` : '—'}
              </div>
            </div>
            <div className="rounded-xl border border-[#dadce0] bg-white p-2">
              <div className="text-[10px] text-[#5f6368]">最近作答最优率</div>
              <div className="mt-0.5 font-mono text-sm font-bold text-[#1967d2]">
                {decisionStats.totalAttempted > 0 ? `${decisionStats.accuracyPct}%` : '—'}
              </div>
            </div>
            <div className="rounded-xl border border-[#dadce0] bg-white p-2">
              <div className="text-[10px] text-[#5f6368]">模拟盘完赛（最近 {RUN_LIMIT} 局）</div>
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
                {focusDim.hasEvidence ? '已练习维度中的复习建议' : '建议起点'} · {focusDim.labelZh}
                {focusDim.hasEvidence && `（当前 ${focusDim.score}/100）`}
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
                      className="inline-flex max-w-full items-center gap-1.5 rounded-xl border border-[#dadce0] bg-white px-3 py-1.5 text-left text-xs transition hover:border-[#1a73e8] hover:bg-[#e8f0fe]/40"
                    >
                      <span className="font-mono font-bold text-[#1967d2]">{cid}</span>
                      <span className="min-w-0 max-w-[200px] truncate text-[#444746]">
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
                  {wrongItems.map((w, idx) => (
                    <button
                      key={`${w.caseId}_${w.scope}_${w.issueId ?? idx}`}
                      type="button"
                      onClick={() => onOpenCase(w.caseId, 2, w.issueId ?? 'main')}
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
