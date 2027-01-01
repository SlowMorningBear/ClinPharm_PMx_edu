import { useText } from '../i18n';
import { useLocalized } from '../i18n/content';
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
import { CASE_SUMMARIES as SOURCE_CASES, LIBRARY_COUNTS } from '@web/data/libraryMeta';
import type { TrackId } from '@web/data/curriculumTracks';
import {
  computeCompetencyRadar,
  getDecisionStats,
  getWrongDecisionItems,
  importLearningProfileJson,
  type LearningProfile,
} from '@web/utils/learningProfile';

const feedback: Record<string, string> = {
  "导入失败。请核对版本、题号、选项、成绩及战报格式。现有档案未变。": "Import failed. Check the version, questions, options, scores and campaign format. Your current record is unchanged.",
  "两份档案内容相同，未重复写入。": "These records match. No changes made.",
  "无法读取文件，原档案未变。": "Could not read the file. Your record is unchanged.",
  "已恢复档案，损坏原文可下载。": "Record restored. You can download the damaged original.",
  "已替换并保存。可从导入前的备份恢复。": "Record replaced and saved. You can restore the previous backup.",
  "未能保存新档案，原记录未替换。": "Could not save the new record. Your previous record is unchanged."
};
const dimensionsEn: Record<string, [string, string]> = {
  fih_translation: ['Foundations and first-in-human translation', 'FIH'],
  dose_biopharm: ['Dose optimization, formulation and food effects', 'Dose'],
  ddi_special_pop: ['Interactions, QTc, organ impairment and special populations', 'DDI'],
  biologics_frontier: ['Biologics, CNS and emerging modalities', 'Biologics'],
  pmx_modeling: ['Pharmacometrics and global oversight', 'PMx'],
  war_room_campaign: ['Drug development campaigns', 'Campaign'],
};

const RadarChart = React.lazy(() => import('./CompetencyRadarChart').catch(() => ({
  default: () => <ResourceRecovery message={useText()('雷达图加载失败，仍可查看上方摘要。', 'Chart unavailable. The summary above is still available.')} />,
})));

function RadarDisclosure({ dimensions }: { dimensions: ReturnType<typeof computeCompetencyRadar> }) {
  const t = useText();
  const [expanded, setExpanded] = useState(false);
  const id = React.useId();
  return (
    <>
      <button
        type="button"
        className="rounded-full bg-white px-3 py-2 text-xs font-semibold text-blue-800 ring-1 ring-blue-200"
        aria-expanded={expanded}
        aria-controls={id}
        onClick={() => setExpanded(open => !open)}
      >
        {expanded ? t('收起雷达图', "Hide chart") : t('展开完整雷达图', "Show radar chart")}
      </button>
      <div id={id} hidden={!expanded}>
        {expanded && (
          <PageBoundary routeKey={id}>
            <React.Suspense fallback={<p role="status" className="my-3 text-xs">{t("正在加载雷达图…", "Loading chart\u2026")}</p>}>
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
  const t = useText();
  const CASE_SUMMARIES = useLocalized(SOURCE_CASES);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importFeedback, setImportFeedback] = useState<string | null>(null);

  const [incoming, setIncoming] = useState<LearningProfile | null>(null);
  const changes = useMemo(() => incoming && profileChanges(profile, incoming), [profile, incoming]);
  const reading = useRef(0);
  const dimensions = useMemo(
    () => computeCompetencyRadar(profile, CASE_SUMMARIES).map(d => ({
      ...d,
      labelZh: t(d.labelZh, dimensionsEn[d.id][0]),
      shortLabelZh: t(d.shortLabelZh, dimensionsEn[d.id][1]),
    })),
    [profile, CASE_SUMMARIES, t]
  );
  const decisionStats = useMemo(() => getDecisionStats(profile), [profile]);
  const wrongItems = useMemo(
    () => getWrongDecisionItems(profile, CASE_SUMMARIES),
    [profile, CASE_SUMMARIES]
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
      aria-label={t("个人能力雷达与错题复盘", "Skills and review")}
      className="border-t border-[#dadce0] p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e8eaed] pb-4">
        <div>
          <h2 className="text-base font-semibold">{t("我的练习档案", "Practice record")}</h2>
          <p className="mt-0.5 text-xs text-[#5f6368]">
            {t(
              `记录 ${totalDecisionPool} 道决策题、工坊进度（${(profile.completedClinicIds ?? []).length}/${LIBRARY_COUNTS.clinic}）与模拟盘战绩。模拟盘统计和导出只取最近 ${RUN_LIMIT} 局。首答率与雷达分数仅描述练习表现，不能据此认定已掌握新情境中的决策。`,
              `Tracks ${totalDecisionPool} decisions, workshop progress (${(profile.completedClinicIds ?? []).length}/${LIBRARY_COUNTS.clinic}) and campaign results. Statistics and exports include the last ${RUN_LIMIT} campaigns. Practice scores alone cannot establish proficiency in unfamiliar situations.`
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => downloadProfile(profile)}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#dadce0] bg-white px-3.5 py-1.5 text-xs font-medium text-[#444746] transition hover:bg-[#f0f4f9]"
          >
            <Download className="h-3.5 w-3.5" />
            {t("导出档案 JSON", "Export JSON")}
          </button>
          <button
            type="button"
            disabled={unreadable === 'protected'}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#dadce0] bg-white px-3.5 py-1.5 text-xs font-medium text-[#444746] transition hover:bg-[#f0f4f9]"
          >
            <Upload className="h-3.5 w-3.5" />
            {t("导入档案", "Import record")}
          </button>
          {original != null && (
            <button type="button" className="rounded-full border px-3 py-1.5 text-xs"
              onClick={() => downloadProfile(original)}>{t("下载上次恢复前的原档案", "Download the original record before recovery")}</button>
          )}
          {backup && unreadable !== 'protected' && (
            <button type="button" className="rounded-full border px-3 py-1.5 text-xs"
              onClick={() => { reading.current++; preview(backup); }}>{t("恢复上次导入前的档案", "Restore the backup from before import")}</button>
          )}
          <input
            aria-label={t("选择学习档案 JSON", "Choose a progress JSON file")}
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={handleImportFile}
            className="hidden"
          />
        </div>
      </div>

      {incoming && changes && (
        <div role="region" aria-label={t("档案变更预览", "Preview changes to your record")} className="mt-3 space-y-2 rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950">
          <p className="font-bold">{t('将替换当前学习档案 · 新增', 'Replace your record · Add')} {changes.added}{t(' 项，移除', ', remove')} {changes.removed}{t(' 项，覆盖', ', overwrite')} {changes.changed}{t(' 项', '')}</p>
          <p>{t('替换后共', 'New totals ·')} {incoming.completedCaseIds.length} {t('课已完成，', 'completed cases, ')}{getDecisionStats(incoming).lifetimeAttempted} {t('题已答，','questions answered, ')}{incoming.campaignRuns.length} {t('局战报。', 'campaigns. ')}{recovering
            ? t('将保留最近一份损坏原文和现有导入备份。', "The most recent damaged record and current import backup will be retained.")
            : t('仅在本设备保留一份导入前备份。', "One pre-import backup will be kept on this device.")}</p>
          <p>{t("旧版档案若只有首次对错记录，将保留该结果，无法补回原选项与作答时间。", "For older records that stored only first-attempt correctness, the result is preserved. The choice and time cannot be recovered.")}</p>
          <div className="flex flex-wrap gap-3">
            <button type="button" className="rounded-lg bg-amber-900 px-3 py-2 font-bold text-white" onClick={() => {
              if (onImportProfile(incoming)) {
                setImportFeedback(recovering ? '已恢复档案，损坏原文可下载。' : '已替换并保存。可从导入前的备份恢复。');
                setIncoming(null);
              } else setImportFeedback('未能保存新档案，原记录未替换。');
            }}>{recovering ? t('确认恢复并替换损坏档案', "Restore and replace damaged record") : t('备份并确认替换', "Back up and replace")}</button>
            <button type="button" onClick={() => setIncoming(null)}>{t("取消导入", "Cancel import")}</button>
          </div>
        </div>
      )}

      {importFeedback && (
        <div role="status" className="mt-3 rounded-xl border border-[#a8c7fa] bg-[#e8f0fe] px-3.5 py-2 text-xs font-medium text-[#1967d2]">
          {t(importFeedback, feedback[importFeedback])}
        </div>
      )}

      <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: 6-Dimension Radar Chart */}
        <div className="rounded-2xl border border-[#e8eaed] bg-[#f8f9fa] p-4 lg:col-span-5">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-x-1 text-xs">
            <span className="font-semibold text-[#1f1f1f]">{t("六维练习记录 (0–100)", "Six skills (0\u2013100)")}</span>
            <span className="font-mono text-[11px] text-[#5f6368]">
              {t("当前题版", "Current versions")} {decisionStats.totalAttempted}/{totalDecisionPool}
            </span>
          </div>
          {decisionStats.earlierFirstAttempts > 0 && <p className="mb-2 text-xs leading-relaxed text-slate-600">
            {t(
              `首答最优率包含 ${decisionStats.earlierFirstAttempts} 道旧版题目的首次作答。最近作答最优率、错题记录和雷达图中的答题得分仅统计当前版本的作答。`,
              `First-attempt scores include answers to earlier versions of ${decisionStats.earlierFirstAttempts} ${decisionStats.earlierFirstAttempts === 1 ? 'question' : 'questions'}. The latest score, missed questions and the decision scores on the radar chart use only answers to current versions.`,
            )}
          </p>}
          {decisionStats.outdated.length > 0 && <details className="rounded-lg bg-white p-2 text-xs">
            <summary className="cursor-pointer py-1 font-semibold text-blue-800">
              {decisionStats.outdated.length} {t("道题已更新，重新练习", "updated questions to revisit")}
            </summary>
            <div className="mt-1 flex max-h-44 flex-wrap gap-1 overflow-y-auto">
              {decisionStats.outdated.map(({ caseId, question }) => (
                <button key={caseId + question} className="min-h-10 rounded-lg px-2 text-blue-800 hover:bg-blue-50"
                  onClick={() => onOpenCase(caseId, 2, question)}>
                  {question === 'main' ? caseId + t(' 主决策', " Main decision") : question}
                </button>
              ))}
            </div>
          </details>}
          <dl aria-label={t("六维练习摘要", "Summary of six skill scores")} className="mt-4 space-y-2 text-xs">
            {dimensions.map(d => (
              <div className="flex items-center justify-between gap-2" key={d.id}>
                <dt>{d.shortLabelZh}</dt>
                <dd className="font-mono text-slate-600">{d.hasEvidence ? d.score + ' / 100' : t('暂无数据', "No data")}</dd>
              </div>
            ))}
          </dl>
          {results.length !== dimensions.length && (
            <p className="mt-2 text-[11px] text-slate-500">{t("每个维度有练习记录后可展开完整雷达图。仅勾选完成的课程不计为作答。", "Practice all six skills to unlock the radar chart. Marking a case complete does not count as answering a question.")}</p>
          )}

          <div className="mt-2 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl border border-[#dadce0] bg-white p-2">
              <div className="text-[10px] text-[#5f6368]">{t("首次作答选出最佳答案的比例", "Best answer on first attempt")}</div>
              <div className="mt-0.5 font-mono text-sm font-bold text-[#137333]">
                {decisionStats.lifetimeAttempted > 0 ? `${decisionStats.firstAttemptAccuracyPct}%` : '—'}
              </div>
            </div>
            <div className="rounded-xl border border-[#dadce0] bg-white p-2">
              <div className="text-[10px] text-[#5f6368]">{t("最近作答选出最佳答案的比例", "Best answer on latest attempt")}</div>
              <div className="mt-0.5 font-mono text-sm font-bold text-[#1967d2]">
                {decisionStats.totalAttempted > 0 ? `${decisionStats.accuracyPct}%` : '—'}
              </div>
            </div>
            <div className="rounded-xl border border-[#dadce0] bg-white p-2">
              <div className="text-[10px] text-[#5f6368]">{t('研发模拟完成次数（最近', 'Campaigns completed (last')} {RUN_LIMIT}{t(' 局）', ')')}</div>
              <div className="mt-0.5 font-mono text-sm font-bold text-[#7627bb]">
                {profile.campaignRuns.length} {t('局', profile.campaignRuns.length === 1 ? 'run' : 'runs')}
              </div>
            </div>
          </div>
        </div>

        {results.length === dimensions.length && (
          <div className="min-w-0 lg:col-span-12">
            <RadarDisclosure dimensions={dimensions} />
          </div>
        )}

        {/* Right: Adaptive Focus Recommendation + Wrong Decision Notebook */}
        <div className="flex min-w-0 flex-col gap-4 lg:col-span-7 lg:col-start-6 lg:row-start-1">
          {/* Adaptive Priority Focus */}
          <div className="rounded-2xl border border-[#a8c7fa] bg-[#f0f4f9] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1967d2]">
                <Target className="h-4 w-4" />
                {focusDim.hasEvidence ? t('已练习技能的复习建议', "Suggested review") : t('建议起点', "Start here")} · {focusDim.labelZh}
                {focusDim.hasEvidence && t(`（当前 ${focusDim.score}/100）`, ` (${focusDim.score}/100)`)}
              </div>
              {focusDim.recommendedTrackId ? (
                <button
                  type="button"
                  onClick={() => onOpenTrack(focusDim.recommendedTrackId!)}
                  className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-[11px] font-medium text-[#1967d2] ring-1 ring-[#dadce0] hover:bg-[#e8f0fe]"
                >
                  {t("打开对应专题", "Open track")} <ArrowRight className="h-3 w-3" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onLaunchCampaign}
                  className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-[11px] font-medium text-[#1967d2] ring-1 ring-[#dadce0] hover:bg-[#e8f0fe]"
                >
                  {t("开始研发模拟", "Start a campaign")} <ArrowRight className="h-3 w-3" />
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
                {t("在研发模拟中尝试不同类型的药物，如 CD3 双抗、GalNAc 偶联 siRNA 或放射性配体。确认最终报告后，系统会记录第六项技能的练习结果。", "Try a CD3 bispecific antibody, a GalNAc-conjugated siRNA or a radioligand in a campaign. Finalize the report to record your result for the sixth skill.")}
              </p>
            )}
          </div>

          {/* Wrong-Answer Review Notebook + Recent War Room Runs */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-[#e8eaed] bg-white p-4">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1f1f1f]">
                  <AlertTriangle className="h-3.5 w-3.5 text-[#b06000]" />
                  {t("待复习题目", "Questions to review")} ({wrongItems.length})
                </span>
              </div>
              {wrongItems.length === 0 ? (
                <p className="mt-2.5 text-xs leading-relaxed text-[#5f6368]">
                  {t("暂无待复习的题目。在案例第 2 幕回答主问题或 4 道后续问题时，如果未选出最佳答案，该题就会出现在这里。", "No questions to review yet. Questions appear here when you miss the best answer to the main question or one of the four follow-up questions in step 2.")}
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
                          {w.scope === 'MAIN' ? t('主决策', "Main decision") : `${t('议题', 'Question')} ${w.issueId}`}
                        </span>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          w.verdict === 'HIGH_RISK'
                            ? 'bg-[#fce8e6] text-[#c5221f]'
                            : 'bg-[#fef7e0] text-[#b06000]'
                        }`}
                      >
                        {w.verdict === 'HIGH_RISK' ? t('高风险', "High risk") : t('次优', "Suboptimal")}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-[#e8eaed] bg-white p-4">
              <div className="text-xs font-semibold text-[#1f1f1f]">
                {t("最近的研发模拟", "Recent campaigns")} ({profile.campaignRuns.length})
              </div>
              {profile.campaignRuns.length === 0 ? (
                <p className="mt-2.5 text-xs leading-relaxed text-[#5f6368]">
                  {t("完成研发模拟的最终评审后，这里会记录成绩、药物类型、上市后研究要求（PMR）数量和随机种子。", "Complete a final campaign review to record the grade, archetype, PMR count and seed.")}
                </p>
              ) : (
                <div className="mt-2.5 max-h-36 space-y-1.5 overflow-y-auto pr-1">
                  {profile.campaignRuns.map((run) => (
                    <div
                      key={run.id}
                      className="flex items-center justify-between rounded-xl border border-[#e8eaed] bg-[#f8f9fa] px-2.5 py-1.5 text-[11px]"
                    >
                      <div className="min-w-0 truncate">
                        <span className="font-mono font-semibold text-[#1f1f1f]">{run.codeName}</span>
                        <span className="ml-1.5 text-[#5f6368]">{t("种子", "Seed")} {run.seed}</span>
                      </div>
                      <span className="shrink-0 font-mono font-bold text-[#1967d2]">
                        {run.letterGrade} · {run.overallScore}{t('分',' pts')}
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
