import { categoryZh } from '../i18n/catalogLabels';
import { useLanguage, useText } from '../i18n';
import { CopyButton } from './CopyButton';
import { shuffledOptions, visibleOptionLabel } from '@web/utils/assessment';
import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Cpu,
  FileSpreadsheet,
  GitBranch,
  Layers,
  Lock,
  MessageSquareWarning,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import type {
  ProgramDossier,
  ProgramIssue,
  ProgramIssueCategory,
} from '@library/schema/schemas';
import { IssueProvenanceBadge } from '@web/components/Badges';

const CATEGORY_META: Record<
  ProgramIssueCategory,
  { labelZh: string; labelEn: string; badgeClass: string }
> = {
  FIH_PK_TARGET: {
    labelZh: '首次人体试验 / PK 目标',
    labelEn: 'First-in-human translation / PK targets',
    badgeClass: 'bg-sky-50 text-sky-800 ring-sky-200',
  },
  FORMULATION_CMC_BRIDGE: {
    labelZh: '制剂转换 / CMC 桥接',
    labelEn: 'Formulation changes / CMC bridging',
    badgeClass: 'bg-amber-50 text-amber-800 ring-amber-200',
  },
  FDA_DOSE_BACKFILL: {
    labelZh: 'FDA 剂量问题 / 扩充队列',
    labelEn: 'FDA dose questions / Backfill',
    badgeClass: 'bg-rose-50 text-rose-800 ring-rose-200',
  },
  MIDD_MODEL_WAIVER: {
    labelZh: 'MIDD / 研究豁免与设计',
    labelEn: 'MIDD / Study waivers and design',
    badgeClass: 'bg-indigo-50 text-indigo-800 ring-indigo-200',
  },
  CLINOPS_BIOANALYTICAL: {
    labelZh: '临床运营 / 生物分析',
    labelEn: 'Clinical operations / Bioanalysis',
    badgeClass: 'bg-teal-50 text-teal-800 ring-teal-200',
  },
  DDI_ORGAN_SAFETY: {
    labelZh: 'DDI / 器官功能受损 / 安全范围',
    labelEn: 'DDIs / Organ impairment / Safety margins',
    badgeClass: 'bg-purple-50 text-purple-800 ring-purple-200',
  },
  GLOBAL_FILING_LABEL: {
    labelZh: '全球申报 / 美国处方信息',
    labelEn: 'Global submissions / US prescribing information',
    badgeClass: 'bg-slate-100 text-slate-800 ring-slate-300',
  },
};

/* -------------------------------------------------------------------------- */
/* ACT 1: FULL-LIFECYCLE PROGRAM CASCADE & MULTI-PROBLEM MAP                  */
/* -------------------------------------------------------------------------- */
export const ProgramCascadeMap: React.FC<{
  dossier: ProgramDossier;
  onJumpToIssueDecision: (issueId: string) => void;
}> = ({ dossier, onJumpToIssueDecision }) => {
  const t = useText();
  const labelField = useLanguage() === 'en' ? 'labelEn' : 'labelZh';
  const [selectedId, setSelectedId] = useState<string>(
    dossier.lifecycleIssues[0]?.issueId ?? ''
  );
  const [provFilter, setProvFilter] = useState<
    'ALL' | 'TEACHING_ADAPTATION' | 'HIGH_PROBABILITY_DERIVED_SCENARIO'
  >('ALL');

  const filteredIssues = dossier.lifecycleIssues.filter(
    (iss) => provFilter === 'ALL' || iss.provenanceTag === provFilter
  );
  const activeIssue: ProgramIssue =
    filteredIssues.find((i) => i.issueId === selectedId) ??
    filteredIssues[0] ??
    dossier.lifecycleIssues[0];

  const adaptedCount = dossier.lifecycleIssues.filter(
    (i) => i.provenanceTag === 'TEACHING_ADAPTATION'
  ).length;
  const derivedCount = dossier.lifecycleIssues.length - adaptedCount;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <GitBranch className="h-4 w-4 text-pharma-700" />
            <h2 className="text-base font-bold text-slate-900">
              {t(`本项目的 ${dossier.lifecycleIssues.length} 个议题如何相互影响`, `How the ${dossier.lifecycleIssues.length} issues in this program interact`)}
            </h2>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            {labelField === 'labelEn' ? (
              <>Decisions at one stage affect others. <strong>Teaching adaptations</strong> draw on published or historical cases. <strong>Hypothetical scenarios</strong> are for practice. Neither represents a direct quote from an agency.</>
            ) : (
              <>各阶段议题会相互影响。标为<strong>教学改写</strong>的内容以文献或历史案例为背景，标为<strong>假设推演</strong>的内容用于演练。两者都不能作为机构原话引用。</>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <button
            onClick={() => setProvFilter('ALL')}
            className={`rounded-lg px-2.5 py-1 font-semibold transition ${
              provFilter === 'ALL'
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            {t('全部 (', 'All (')}{dossier.lifecycleIssues.length})
          </button>
          <button
            onClick={() => setProvFilter('TEACHING_ADAPTATION')}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-semibold transition ${
              provFilter === 'TEACHING_ADAPTATION'
                ? 'bg-emerald-700 text-white'
                : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
            }`}
          >
            <ShieldCheck className="h-3 w-3" />
            {t('教学改写 (', 'Teaching adaptations (')}{adaptedCount})
          </button>
          <button
            onClick={() => setProvFilter('HIGH_PROBABILITY_DERIVED_SCENARIO')}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-semibold transition ${
              provFilter === 'HIGH_PROBABILITY_DERIVED_SCENARIO'
                ? 'bg-amber-600 text-white'
                : 'bg-amber-50 text-amber-800 hover:bg-amber-100'
            }`}
          >
            <Sparkles className="h-3 w-3" />
            {t('假设推演 (', 'Hypothetical scenarios (')}{derivedCount})
          </button>
        </div>
      </div>

      {/* Horizontal / Grid Issue Step Cards */}
      <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        {filteredIssues.map((iss, idx) => {
          const isSelected = activeIssue?.issueId === iss.issueId;
          const cat = CATEGORY_META[iss.category];
          return (
            <button
              key={iss.issueId}
              onClick={() => setSelectedId(iss.issueId)}
              className={`flex flex-col justify-between rounded-xl border p-3.5 text-left transition ${
                isSelected
                  ? 'border-pharma-600 bg-pharma-50/70 ring-2 ring-pharma-500/20'
                  : 'border-slate-200 bg-slate-50/50 hover:border-slate-300 hover:bg-white'
              }`}
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <span className="font-mono text-[10px] font-bold text-slate-500">
                    #{idx + 1} · {t(categoryZh[iss.stage], iss.stage)}
                  </span>
                  <IssueProvenanceBadge tag={iss.provenanceTag} compact />
                </div>
                <div className="mt-1.5 text-xs font-bold leading-snug text-slate-900">
                  {iss.titleZh}
                </div>
              </div>
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1">
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${cat.badgeClass}`}
                >
                  {cat[labelField]}
                </span>
                <span className="text-[10px] font-semibold text-pharma-700">
                  {iss.modelingLeverage.modelType}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected Workstream Deep-Dive Card */}
      {activeIssue && (
        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/60 p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded bg-slate-900 px-2 py-0.5 font-mono text-[11px] font-bold text-white">
                  {t(categoryZh[activeIssue.stage], activeIssue.stage)}
                </span>
                <span
                  className={`rounded px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${
                    CATEGORY_META[activeIssue.category].badgeClass
                  }`}
                >
                  {CATEGORY_META[activeIssue.category][labelField]}
                </span>
                <IssueProvenanceBadge tag={activeIssue.provenanceTag} />
              </div>
              <h3 className="mt-2 text-base font-bold text-slate-900">
                {activeIssue.titleZh}
              </h3>
              {labelField === 'labelZh' && (
                <p className="font-mono text-[11px] text-slate-500">{activeIssue.titleEn}</p>
              )}
            </div>
            <button
              onClick={() => onJumpToIssueDecision(activeIssue.issueId)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-pharma-700 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-pharma-800"
            >
              {t('进入 Act 2 作答', 'Decide in Act 2')}
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Provenance Basis Banner */}
          <div
            className={`mt-3 rounded-lg p-3 text-xs leading-relaxed ring-1 ${
              activeIssue.provenanceTag === 'TEACHING_ADAPTATION'
                ? 'bg-emerald-50/70 text-emerald-950 ring-emerald-200'
                : 'bg-amber-50/70 text-amber-950 ring-amber-200'
            }`}
          >
            <strong>
              {activeIssue.provenanceTag === 'TEACHING_ADAPTATION'
                ? t('教学改写的背景资料　', 'Background for this adaptation · ')
                : t('假设推演的背景资料　', 'Background for this hypothetical scenario · ')}
            </strong>
            {activeIssue.provenanceBasisZh}
            <span className="ml-2 font-mono text-[11px] opacity-80">
              [{activeIssue.referenceAnchor}]
            </span>
          </div>

          <div className="mt-4 grid gap-3 lg:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs leading-relaxed">
              <div className="font-bold text-slate-900">{t('决策背景', 'What prompted the decision')}</div>
              <p className="mt-1.5 text-slate-700">{activeIssue.triggerContextZh}</p>
            </div>
            <div className="rounded-xl border border-rose-200 bg-rose-50/40 p-4 text-xs leading-relaxed">
              <div className="font-bold text-rose-900">
                {t('对其他研发阶段的影响', 'Impact on other stages')}
              </div>
              <p className="mt-1.5 text-rose-950/90">
                {activeIssue.downstreamCascadeZh}
              </p>
            </div>
          </div>

          <div className="mt-3 grid gap-3 lg:grid-cols-3 text-xs leading-relaxed">
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-3.5">
              <div className="font-bold text-indigo-900">
                {t('模型的作用 (', 'Role of modeling (')}{activeIssue.modelingLeverage.modelType})
              </div>
              <p className="mt-1 text-indigo-950/85">
                <strong>{t('拟解决的问题 · ', 'Question addressed · ')}</strong>
                {activeIssue.modelingLeverage.questionAnsweredZh}
              </p>
              <p className="mt-1 text-indigo-950/85">
                <strong>{t('可能减少的研究工作 · ', 'Potential to reduce study requirements · ')}</strong>
                {activeIssue.modelingLeverage.clinicalBurdenSavedZh}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3.5">
              <div className="font-bold text-slate-900">{t('定量研究与分析要求', 'Quantitative study and analysis requirements')}</div>
              <p className="mt-1 text-slate-700">
                {activeIssue.quantitativeDesignSpecZh}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3.5">
              <div className="font-bold text-slate-900">{t('各团队的关注点与取舍', 'Cross-functional priorities and trade-offs')}</div>
              <p className="mt-1 text-slate-700">
                {activeIssue.crossFunctionalAlignmentZh}
              </p>
              <div className="mt-2 flex flex-wrap gap-1">
                {activeIssue.involvedGroups.map((g) => (
                  <span
                    key={g}
                    className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700"
                  >
                    {g}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* ACT 2: MULTI-ISSUE BLIND DECISION WORKBENCH                                */
/* -------------------------------------------------------------------------- */
export const MultiIssueDecisionWorkbench: React.FC<{
  dossier: ProgramDossier;
  activeIssueId: string;
  onSelectIssue: (issueId: string) => void;
  selections: Record<string, string>;
  locked: Record<string, boolean>;
  onChooseOption: (issueId: string, optId: string) => void;
  onRetryIssue: (issueId: string) => void;
  onLockIssue: (issueId: string) => void;
}> = ({
  dossier,
  activeIssueId,
  onSelectIssue,
  selections,
  locked,
  onChooseOption,
  onLockIssue,
  onRetryIssue,
}) => {
  const t = useText();
  const labelField = useLanguage() === 'en' ? 'labelEn' : 'labelZh';
  const issue =
    dossier.lifecycleIssues.find((i) => i.issueId === activeIssueId) ??
    dossier.lifecycleIssues[0];

  // Shuffle stable IDs so translated labels can change without moving the options.
  const optionIds = JSON.stringify(dossier.lifecycleIssues.map(({ issueId, miniDecision }) =>
    [issueId, miniDecision.options.map(opt => opt.id)]));
  const orderedByIssue = React.useMemo(() => {
    const ids: [string, string[]][] = JSON.parse(optionIds);
    return new Map(ids.map(([id, options]) => [id, shuffledOptions(options)]));
  }, [optionIds]);
  const totalIssues = dossier.lifecycleIssues.length;
  const lockedCount = dossier.lifecycleIssues.filter((i) => locked[i.issueId]).length;
  const optimalCount = dossier.lifecycleIssues.filter((i) => {
    if (!locked[i.issueId]) return false;
    const chosen = selections[i.issueId];
    return i.miniDecision.options.find((o) => o.id === chosen)?.verdict === 'OPTIMAL';
  }).length;

  const isLocked = !!locked[issue.issueId];
  const chosenId = selections[issue.issueId] ?? null;
  const chosenOpt = issue.miniDecision.options.find((o) => o.id === chosenId);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-pharma-700" />
            <h2 className="text-base font-bold text-slate-900">
              {t(`项目各阶段的决策练习（共 ${totalIssues} 题）`, `Practice across the program lifecycle · ${totalIssues} decisions`)}
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            {t('结合本项目各研发阶段的信息逐题作答，提交后即可查看该题的解析。', 'Use the information from each stage of development to make a decision. Submit each answer to see the reasoning.')}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">
            {t(`已完成 ${lockedCount} / ${totalIssues}`, `Completed ${lockedCount} of ${totalIssues}`)}
          </span>
          {lockedCount > 0 && (
            <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200">
              {t(`最优选择 ${optimalCount} / ${lockedCount}`, `Optimal choices · ${optimalCount} of ${lockedCount}`)}
            </span>
          )}
        </div>
      </div>

      {/* Issue Selector Pills */}
      <div className="mt-4 flex flex-wrap gap-2">
        {dossier.lifecycleIssues.map((iss, idx) => {
          const isActive = iss.issueId === issue.issueId;
          const done = !!locked[iss.issueId];
          const optHit =
            done &&
            iss.miniDecision.options.find((o) => o.id === selections[iss.issueId])
              ?.verdict === 'OPTIMAL';
          return (
            <button
              key={iss.issueId}
              onClick={() => onSelectIssue(iss.issueId)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                isActive
                  ? 'border-pharma-600 bg-pharma-600 text-white shadow-sm'
                  : done
                  ? optHit
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                    : 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-white'
              }`}
            >
              <span>
                {t(`议题 ${idx + 1} ·`, `Issue ${idx + 1} ·`)} {CATEGORY_META[iss.category][labelField]}
              </span>
              {done &&
                (optHit ? (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                ) : (
                  <AlertTriangle className="h-3.5 w-3.5" />
                ))}
            </button>
          );
        })}
      </div>

      {/* Active Mini-Decision Panel */}
      <div id={'decision-' + issue.issueId} tabIndex={-1} className="scroll-mt-36 mt-4 rounded-xl border border-slate-200 bg-slate-50/70 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded bg-slate-900 px-2 py-0.5 font-mono text-[11px] font-bold text-white">
              {t(categoryZh[issue.stage], issue.stage)}
            </span>
            <IssueProvenanceBadge tag={issue.provenanceTag} />
          </div>
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500">
            <Users className="h-3.5 w-3.5" />
            {issue.involvedGroups.join(' · ')}
          </span>
        </div>

        <h3 className="mt-2.5 text-sm font-bold text-slate-900">{issue.titleZh}</h3>
        <p className="mt-1.5 text-xs leading-relaxed text-slate-700">
          {issue.triggerContextZh}
        </p>

        <div className="mt-3 rounded-lg bg-white p-3 text-xs font-semibold text-pharma-900 ring-1 ring-pharma-200/80">
          {t('决策问题 · ', 'Decision · ')}{issue.miniDecision.promptZh}
        </div>

        <div className="mt-3 grid gap-2.5">
          {orderedByIssue.get(issue.issueId)?.map((id) => {
            const opt = issue.miniDecision.options.find(option => option.id === id)!;
            const selected = chosenId === opt.id;
            const cleanLabel = visibleOptionLabel(opt.label);
            const lockedStyle =
              opt.verdict === 'OPTIMAL'
                ? 'border-emerald-400 bg-emerald-50/60'
                : opt.verdict === 'SUBOPTIMAL'
                ? 'border-amber-300 bg-amber-50/50'
                : 'border-rose-300 bg-rose-50/50';
            return (
              <button
                key={opt.id}
                aria-pressed={selected}
                aria-disabled={isLocked}
                onClick={() => !isLocked && onChooseOption(issue.issueId, opt.id)}
                className={`rounded-xl border p-3.5 text-left transition ${
                  isLocked
                    ? selected
                      ? `${lockedStyle} ring-2 ring-pharma-500/30`
                      : opt.verdict === 'OPTIMAL'
                      ? 'border-emerald-300 bg-emerald-50/30'
                      : 'border-slate-200 bg-white opacity-85'
                    : selected
                    ? 'border-pharma-600 bg-pharma-50/80 ring-2 ring-pharma-500/20'
                    : 'border-slate-200 bg-white hover:border-pharma-300'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900">
                    {cleanLabel}
                  </span>
                  {isLocked && selected && (
                    <span className="text-xs font-semibold text-pharma-800">{t('你的提交', 'Your choice')}</span>
                  )}
                  {isLocked && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        opt.verdict === 'OPTIMAL'
                          ? 'bg-emerald-600 text-white'
                          : opt.verdict === 'SUBOPTIMAL'
                          ? 'bg-amber-600 text-white'
                          : 'bg-rose-600 text-white'
                      }`}
                    >
                      {opt.verdict === 'OPTIMAL' && t('✓ 最优解 (OPTIMAL)', '✓ Optimal')}
                      {opt.verdict === 'SUBOPTIMAL' && t('△ 次优 (SUBOPTIMAL)', '△ Suboptimal')}
                      {opt.verdict === 'HIGH_RISK' && t('✕ 高风险 (HIGH RISK)', '✕ High risk')}
                    </span>
                  )}
                </div>
                {isLocked && (
                  <p className="mt-2 border-t border-slate-200/70 pt-2 text-xs leading-relaxed text-slate-700">
                    {opt.rationaleZh}
                  </p>
                )}
              </button>
            );
          })}
        </div>

        {isLocked && (
          <div className="mt-3 flex flex-wrap items-center gap-3 text-xs">
            <button className="rounded-full border border-blue-300 px-4 py-2 font-bold text-blue-800"
              onClick={() => onRetryIssue(issue.issueId)}>{t('重新作答本议题', 'Retry this decision')}</button>
            <span>{t('提交后更新最近成绩，保留首次结果。', 'Resubmitting updates your latest score and preserves your first result.')}</span>
          </div>
        )}
        {!isLocked ? (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3">
            <span className="text-xs text-slate-600">
              {chosenOpt
                ? t(`已选“${visibleOptionLabel(chosenOpt.label).slice(0, 34)}…”。提交后可查看各选项的解析。`, `Selected “${visibleOptionLabel(chosenOpt.label).slice(0, 48)}…”. Submit to review all options.`)
                : t('请选择一个方案，提交后查看评价和理由。', 'Choose one option and submit to see the verdict and reasoning.')}
            </span>
            <button
              disabled={!chosenOpt}
              onClick={() => onLockIssue(issue.issueId)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
                chosenOpt
                  ? 'bg-pharma-700 text-white hover:bg-pharma-800'
                  : 'cursor-not-allowed bg-slate-200 text-slate-400'
              }`}
            >
              <Lock className="h-3.5 w-3.5" />
              {t('提交并查看解析', 'Submit and see feedback')}
            </button>
          </div>
        ) : (
          <div className="mt-4 grid gap-3 rounded-xl bg-slate-900 p-4 text-xs text-slate-100 md:grid-cols-2">
            <div>
              <div className="font-bold text-sky-300">
                {t('对其他研发阶段的影响与证据局限', 'Impact on other stages and limits of the evidence')}
              </div>
              <p className="mt-1 leading-relaxed text-slate-200">
                {issue.downstreamCascadeZh}
              </p>
              <p className="mt-1.5 text-[11px] text-slate-400">
                {t('依据：', 'Basis · ')}{issue.provenanceBasisZh}
              </p>
            </div>
            <div>
              <div className="font-bold text-emerald-300">
                {t('模型如何帮助精简研究及协调团队工作', 'Model-informed study reductions and implementation')}
              </div>
              <p className="mt-1 leading-relaxed text-slate-200">
                <strong>{issue.modelingLeverage.modelType}：</strong>
                {issue.modelingLeverage.clinicalBurdenSavedZh}
              </p>
              <p className="mt-1.5 leading-relaxed text-slate-300">
                <strong>{t('团队协作 · ', 'Cross-functional action · ')}</strong>
                {issue.crossFunctionalAlignmentZh}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* ACT 3: MIDD MODELING STRATEGY MATRIX (PopPK / PBPK / QSP / CTS)            */
/* -------------------------------------------------------------------------- */
export const MiddStrategyMatrixPanel: React.FC<{ dossier: ProgramDossier }> = ({
  dossier,
}) => {
  const t = useText();
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Cpu className="h-4 w-4 text-indigo-600" />
          <h3 className="text-sm font-bold text-slate-900">
            {t('各研发阶段的 MIDD 策略与研究设计', 'MIDD strategies and study design across development')}
          </h3>
        </div>
        <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 ring-1 ring-indigo-200">
          {t('ICH M15 模型可信度评估', 'Model credibility under ICH M15')}
        </span>
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-2">
        {dossier.middStrategyMatrix.map((row, idx) => (
          <div
            key={idx}
            className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs leading-relaxed"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="rounded-md bg-indigo-700 px-2.5 py-0.5 font-mono text-[11px] font-bold text-white">
                {row.pillar}
              </span>
              <IssueProvenanceBadge tag={row.provenanceTag} compact />
            </div>
            <div className="mt-2.5 font-bold text-slate-900">
              {t('核心决策问题：', 'Key question · ')}{row.decisionQuestionZh}
            </div>
            <div className="mt-2 space-y-1.5 text-slate-700">
              <p>
                <strong className="text-emerald-800">{t('可能减少的临床研究工作 · ', 'Potential to reduce clinical study requirements · ')}</strong>
                {row.clinicalBurdenReducedZh}
              </p>
              <p>
                <strong className="text-slate-800">{t('关键数据输入与假设：', 'Key inputs and assumptions · ')}</strong>
                {row.dataInputsAndAssumptionsZh}
              </p>
              <p>
                <strong className="text-amber-800">{t('ICH M15 模型可信度风险与应对措施 · ', 'ICH M15 credibility risks and safeguards · ')}</strong>
                {row.ichM15CredibilityRiskZh}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* ACT 4: REGULATORY PUSHBACK Q&A PLAYBOOK                                    */
/* -------------------------------------------------------------------------- */
export const RegulatoryPushbackQAPanel: React.FC<{
  dossier: ProgramDossier;
}> = ({ dossier }) => {
  const t = useText();
  const [openIdx, setOpenIdx] = useState<number>(0);

  const adaptedIssues = dossier.lifecycleIssues.filter(
    (i) => i.provenanceTag === 'TEACHING_ADAPTATION'
  ).length;
  const derivedIssues = dossier.lifecycleIssues.length - adaptedIssues;

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <MessageSquareWarning className="h-4 w-4 text-rose-600" />
            <h3 className="text-sm font-bold text-slate-900">
              {t('监管问答练习', 'Practice responding to regulatory questions')}
            </h3>
          </div>
          <div className="flex items-center gap-1.5 text-[11px]">
            <span className="rounded bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-800 ring-1 ring-emerald-200">
              {t(`本案议题：${adaptedIssues} 项教学改写`, `Teaching adaptations (${adaptedIssues})`)}
            </span>
            <span className="rounded bg-amber-50 px-2 py-0.5 font-semibold text-amber-800 ring-1 ring-amber-200">
              {t(`${derivedIssues} 项假设推演`, `Hypothetical scenarios (${derivedIssues})`)}
            </span>
          </div>
        </div>

        <div className="mt-4 space-y-3">
          {dossier.regulatoryPushbackQA.map((qa, idx) => {
            const isOpen = openIdx === idx;
            return (
              <div
                key={idx}
                className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50/50"
              >
                <button
                  onClick={() => setOpenIdx(isOpen ? -1 : idx)}
                  className="flex w-full items-start justify-between gap-3 p-4 text-left hover:bg-slate-50"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-rose-700 px-2 py-0.5 font-mono text-[10px] font-bold text-white">
                        {qa.agency} · Q{idx + 1}
                      </span>
                      <IssueProvenanceBadge tag={qa.provenanceTag} compact />
                    </div>
                    <div className="text-xs font-bold leading-relaxed text-slate-900">
                      "{qa.questionEn}"
                    </div>
                  </div>
                  <span className="shrink-0 rounded-md bg-white px-2 py-1 text-[11px] font-semibold text-slate-600 ring-1 ring-slate-200">
                    {isOpen ? t('收起', 'Collapse') : t('查看答复', 'Show response')}
                  </span>
                </button>

                {isOpen && (
                  <div className="grid gap-3 border-t border-slate-200 bg-white p-4 text-xs leading-relaxed md:grid-cols-3">
                    <div className="rounded-lg bg-amber-50/70 p-3 text-amber-950">
                      <div className="font-bold text-amber-900">
                        {t('可能的审评关注点', 'Potential review concern')}
                      </div>
                      <p className="mt-1">{qa.reviewerConcernZh}</p>
                    </div>
                    <div className="rounded-lg bg-emerald-50/70 p-3 text-emerald-950">
                      <div className="font-bold text-emerald-900">
                        {t('基于定量分析的答复', 'Quantitative response')}
                      </div>
                      <p className="mt-1">{qa.rebuttalStrategyZh}</p>
                    </div>
                    <div className="rounded-lg bg-slate-100 p-3 text-slate-800">
                      <div className="font-bold text-slate-900">
                        {t('备选方案', 'Fallback proposal')}
                      </div>
                      <p className="mt-1">{qa.fallbackPlanZh}</p>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* ACT 5: ACTIONABLE STUDY DESIGN / PROTOCOL AMENDMENT BLUEPRINT              */
/* -------------------------------------------------------------------------- */
export const StudyDesignBlueprintPanel: React.FC<{
  dossier: ProgramDossier;
}> = ({ dossier }) => {
  const t = useText();
  const bp = dossier.studyDesignBlueprint;

  const copyText = [
    `${t('研究或修订方案概要', 'Study or amendment outline')} · ${bp.studyTitle}`,
    `${t('资料性质', 'Source type')} · ${bp.provenanceTag === 'TEACHING_ADAPTATION' ? t('教学改写', 'Teaching adaptation') : t('假设推演', 'Hypothetical scenario')}`,
    `${t('研究目的', 'Objective')} · ${bp.objectiveZh}`,
    `${t('设计概要', 'Study design')} · ${bp.designSummaryZh}`,
    `${t('队列与样本量', 'Cohorts and sample size')} · ${bp.cohortsAndSampleSizeZh}`,
    `${t('PK/PD 采样与生物分析', 'PK/PD sampling and bioanalysis')} · ${bp.pkSamplingAndBioanalysisZh}`,
    `${t('继续或停止研究的定量标准', 'Quantitative go/no-go criteria')} · ${bp.goNoGoCriteriaZh}`,
    `${t('时间与成本影响', 'Timeline and cost implications')} · ${bp.timelineAndCostImpactZh}`,
  ].join('\n');

  return (
    <div className="overflow-hidden rounded-2xl border border-pharma-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-pharma-200 bg-pharma-950 px-5 py-3.5 text-white">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <FileSpreadsheet className="h-4 w-4 text-sky-300" />
            <span className="text-xs font-bold uppercase tracking-wider text-sky-300">
              {t('教学研究方案概要', 'Study outline for this exercise')}
            </span>
            <IssueProvenanceBadge tag={bp.provenanceTag} compact />
          </div>
          <h3 className="mt-1 text-sm font-bold text-white">{bp.studyTitle}</h3>
        </div>
        <CopyButton text={copyText} label={t('复制方案概要', 'Copy study outline')} success={t('已复制方案概要', 'Outline copied')}
          className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20" />
      </div>

      <div className="grid gap-3 p-5 text-xs leading-relaxed sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
          <div className="font-bold text-slate-900">{t('研究目的', 'Study objective')}</div>
          <p className="mt-1 text-slate-700">{bp.objectiveZh}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
          <div className="font-bold text-slate-900">{t('研究设计与随机化', 'Trial design and randomization')}</div>
          <p className="mt-1 text-slate-700">{bp.designSummaryZh}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
          <div className="font-bold text-slate-900">{t('队列设置与样本量依据', 'Cohorts and sample size rationale')}</div>
          <p className="mt-1 text-slate-700">{bp.cohortsAndSampleSizeZh}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
          <div className="font-bold text-slate-900">{t('PK/PD 采样与生物分析', 'PK/PD sampling and bioanalysis')}</div>
          <p className="mt-1 text-slate-700">{bp.pkSamplingAndBioanalysisZh}</p>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5">
          <div className="font-bold text-emerald-900">{t('继续或停止研究的定量标准', 'Quantitative go/no-go criteria')}</div>
          <p className="mt-1 text-emerald-950">{bp.goNoGoCriteriaZh}</p>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3.5">
          <div className="font-bold text-amber-900">{t('关键环节的时间和资源估算', 'Critical path and resource estimates')}</div>
          <p className="mt-1 text-amber-950">{bp.timelineAndCostImpactZh}</p>
        </div>
      </div>
    </div>
  );
};
