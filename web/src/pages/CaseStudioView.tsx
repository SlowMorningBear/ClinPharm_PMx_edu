import { currentDecisions } from '@web/utils/learningProfile';
import { shuffledOptions, visibleOptionLabel } from '@web/utils/assessment';
import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  Clipboard,
  Code2,
  ExternalLink,
  FileText,
  Link2,
  ShieldCheck,
} from 'lucide-react';
import type { CaseModule, Guidance, Precedent } from '@library/schema/schemas';
import { CASE_SUMMARIES } from '@web/data/libraryMeta';
import { loadCaseById, loadGuidances, loadPrecedents } from '@web/data/libraryLoader';
import { CURRICULUM_TRACKS, nextLessonId } from '@web/data/curriculumTracks';
import { ModalityPill, ProvenanceBadge, VerificationBadge } from '@web/components/Badges';
import { ResourceRecovery } from '@web/components/ResourceRecovery';
import { MathFormula } from '@web/components/MathFormula';
import { GuidanceSources } from '@web/components/GuidanceSources';
import { hasAssignment } from '@library/assignments/catalog';
import { GuidedExercise } from '@web/components/GuidedExercise';
import { CourseArtifactCard } from '@web/components/CourseArtifactCard';
import { SimulatorHost } from '@web/components/simulators/SimulatorHost';
import {
  MiddStrategyMatrixPanel,
  MultiIssueDecisionWorkbench,
  ProgramCascadeMap,
  RegulatoryPushbackQAPanel,
  StudyDesignBlueprintPanel,
} from '@web/components/ProgramDossierPanels';
import { buildAbsoluteShareUrl } from '@web/utils/hashRouter';
import type { CaseDecisionRecord, DecisionVerdict } from '@web/utils/learningProfile';

interface CaseStudioViewProps {
  caseId: string;
  initialAct?: number;
  initialQuestion?: string;
  completedCaseIds: string[];
  savedCaseDecision?: CaseDecisionRecord;
  onSelectCase: (id: string) => void;
  onActChange: (act: number, question?: string) => void;
  onToggleComplete: (id: string) => void;
  onRecordMainDecision?: (caseId: string, optionId: string, verdict: DecisionVerdict) => void;
  onRecordMiniDecision?: (
    caseId: string,
    issueId: string,
    optionId: string,
    verdict: DecisionVerdict
  ) => void;
  onBackToMap: () => void;
}

const AssignmentStudio = React.lazy(() => import('@web/components/AssignmentStudio'));

const lessonTitles = new Map(CASE_SUMMARIES.map(c => [c.id, c.titleZh]));

const ACTS = [
  { label: '读案例', guide: '先读项目来信或会议材料，找出团队必须解决的问题。' },
  { label: '做判断', guide: '先独立选择方案，锁定后再对照反馈，复盘每个议题。' },
  { label: '跑模拟', guide: '按练习步骤调整参数，再把模拟结果填回练习。' },
  { label: '查证据', guide: '对照申办方与审评方的观点，核查引文和适用范围。' },
  { label: '做应用', guide: '用本案证据写出建议，再与沟通话术和工作模板对照。' },
];

function focusLessonSection(id: string) {
  const section = document.getElementById(id);
  section?.focus({ preventScroll: true });
  section?.scrollIntoView({ block: 'start' });
}

export const CaseStudioView: React.FC<CaseStudioViewProps> = ({
  caseId,
  initialAct = 1,
  initialQuestion,
  completedCaseIds,
  savedCaseDecision: history,
  onSelectCase,
  onActChange,
  onToggleComplete,
  onRecordMainDecision,
  onRecordMiniDecision,
  onBackToMap,
}) => {
  const [item, setItem] = useState<CaseModule | null>(null);
  const [guidancesList, setGuidancesList] = useState<Guidance[]>([]);
  const [precedentsList, setPrecedentsList] = useState<Precedent[]>([]);

  const act = initialAct;
  const previousAct = React.useRef(act);
  const [simulatorVersion, setSimulatorVersion] = useState(0);
  const [caseFailed, setCaseFailed] = useState(false);
  const [caseRetries, setCaseRetries] = useState(0);
  const [references, setReferences] = useState<'idle' | 'loading' | 'error' | 'ready'>('idle');
  const [refRetries, setRefRetries] = useState(0);
  useEffect(() => {
    let active = true;
    setCaseFailed(false);
    setItem(null);
    loadCaseById(caseId).then(loaded => {
      if (active) setItem(loaded);
    }, () => { if (active) setCaseFailed(true); });
    return () => { active = false; };
  }, [caseId, caseRetries]);

  useEffect(() => {
    if (act !== 4 || !item) return;
    let active = true;
    setReferences('loading');
    Promise.all([loadGuidances(), loadPrecedents()]).then(([g, p]) => {
      if (!active) return;
      setGuidancesList(g);
      setPrecedentsList(p);
      setReferences('ready');
    }, () => { if (active) setReferences('error'); });
    return () => { active = false; };
  }, [act, item, refRetries]);

  const savedCaseDecision = currentDecisions(caseId, history);
  const earlierAnswers = Number(!!history?.main && !savedCaseDecision.main) +
    Object.keys(history?.mini ?? {}).length - Object.keys(savedCaseDecision.mini).length;
  const mainOptions = useMemo(() => shuffledOptions(item?.act2Decision.options ?? []), [item]);
  const [selectedStakeholderIdx, setSelectedStakeholderIdx] = useState<number>(0);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(
    savedCaseDecision?.main?.optionId ?? null
  );
  const [decisionLocked, setDecisionLocked] = useState<boolean>(
    Boolean(savedCaseDecision?.main)
  );
  const [showBlindSpotsEarly, setShowBlindSpotsEarly] = useState<boolean>(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [issueSelections, setIssueSelections] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      Object.entries(savedCaseDecision?.mini ?? {}).map(([k, v]) => [k, v.optionId])
    )
  );
  const [issueLocked, setIssueLocked] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(
      Object.keys(savedCaseDecision?.mini ?? {}).map((k) => [k, true])
    )
  );

  // Keep the next step in view even when it was opened from the bottom of a long lesson.
  useEffect(() => {
    if (!item || act === previousAct.current) return;
    previousAct.current = act;
    if (!initialQuestion) {
      document.querySelector<HTMLButtonElement>('#lesson-steps [aria-current="step"]')?.focus({ preventScroll: true });
      window.scrollTo({ top: 0 });
    }
  }, [act, item, initialQuestion]);

  useEffect(() => {
    setSelectedStakeholderIdx(0);
    setShowBlindSpotsEarly(false);
    setSelectedOptionId(savedCaseDecision?.main?.optionId ?? null);
    setDecisionLocked(Boolean(savedCaseDecision?.main));
    setIssueSelections(
      Object.fromEntries(
        Object.entries(savedCaseDecision?.mini ?? {}).map(([k, v]) => [k, v.optionId])
      )
    );
    setIssueLocked(
      Object.fromEntries(
        Object.keys(savedCaseDecision?.mini ?? {}).map((k) => [k, true])
      )
    );
  }, [caseId]);

  useEffect(() => {
    if (!initialQuestion || act !== 2 || item?.id !== caseId) return;
    // The URL selects the panel during render, so its focus target already exists.
    focusLessonSection('decision-' + initialQuestion);
  }, [initialQuestion, act, caseId, item]);

  const relatedPrecedents = useMemo(
    () =>
      item
        ? precedentsList.filter((p) => item.act4Resolution.relatedPrecedentIds.includes(p.id))
        : [],
    [item, precedentsList]
  );
  const relatedGuidances = useMemo(
    () =>
      item
        ? guidancesList.filter((g) => item.act4Resolution.relatedGuidanceIds.includes(g.id))
        : [],
    [item, guidancesList]
  );

  if (caseFailed) return <ResourceRecovery message={`案例 ${caseId} 加载失败。`}
    retry={caseRetries < 2 ? () => setCaseRetries(n => n + 1) : undefined} />;

  if (!item) {
    return (
      <div className="flex min-h-[300px] items-center justify-center rounded-2xl border border-slate-200 bg-white p-8 text-xs font-semibold text-slate-500 shadow-sm">
        正在按需加载实战案例 {caseId} 全周期项目档案与定量引擎...
      </div>
    );
  }

  const dossier = item.programDossier;
  const totalDecisionPoints = 1 + (dossier?.lifecycleIssues.length ?? 0);
  const completedDecisionPoints =
    (decisionLocked ? 1 : 0) +
    (dossier?.lifecycleIssues.filter((i) => issueLocked[i.issueId]).length ?? 0);

  const isCompleted = completedCaseIds.includes(item.id);
  const selectedOption = item.act2Decision.options.find((o) => o.id === selectedOptionId);

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const nextId = nextLessonId(completedCaseIds, item.id);
  const steps = hasAssignment(item.id)
    ? [...ACTS.slice(0, 4), { label: '写作业', guide: '独立作答并锁定，下载作品后再对照参考答案。' }]
    : ACTS;

  return (
    <div className="space-y-4 [overflow-wrap:anywhere]">
      <div className="flex items-center justify-between gap-2">
        <button onClick={onBackToMap} aria-label="返回分类案例库"
          className="inline-flex min-h-10 shrink-0 items-center gap-1 px-1 text-sm font-medium text-[#0b57d0] hover:underline">
          <ArrowLeft className="h-4 w-4" /> 案例库
        </button>
        <select value={item.id} onChange={e => onSelectCase(e.target.value)} aria-label="快速切换案例"
          className="min-h-10 min-w-0 max-w-md truncate rounded-lg border border-slate-200 bg-white px-2 text-sm">
          {CURRICULUM_TRACKS.map(track => (
            <optgroup key={track.id} label={track.shortTitleZh}>
              {track.caseIds.map(id => (
                <option key={id} value={id}>{completedCaseIds.includes(id) ? '✓ ' : ''}{id} · {lessonTitles.get(id)}</option>
              ))}
            </optgroup>
          ))}
        </select>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white px-3 pb-3 pt-2 sm:px-5 sm:pb-4">
        <div className="flex flex-wrap items-center justify-between gap-x-2">
          <span className="inline-flex items-center gap-2 text-xs font-medium text-[#5f6368]">
            <strong className="font-mono text-sm text-[#0b57d0]">{item.id}</strong>
            {item.scenarioProvenance === 'ILLUSTRATIVE_COMPOSITE_SCENARIO' ? '虚构教学情景' : '教学案例'}
          </span>
          <div className="flex items-center gap-1 text-xs">
            <button type="button" title="复制直达链接" aria-label="复制直达链接"
              onClick={() => handleCopy('share-case', buildAbsoluteShareUrl({
                tab: 'studio', caseId: item.id, act, question: initialQuestion,
              }))}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full text-slate-600 hover:bg-slate-50">
              {copiedId === 'share-case' ? <Check className="h-4 w-4 text-emerald-600" /> : <Link2 className="h-4 w-4" />}
            </button>
            <button onClick={() => onToggleComplete(item.id)} aria-pressed={isCompleted}
              className="inline-flex min-h-10 items-center gap-1 rounded-lg px-1 font-semibold text-[#0b57d0] hover:bg-slate-50">
              <CheckCircle2 className="h-4 w-4" />{isCompleted ? '已完成' : '标记完成'}
            </button>
          </div>
        </div>
        <h1 className="text-base font-bold leading-snug text-slate-900 sm:text-xl">{item.titleZh}</h1>
        <details id="case-context" className="my-1 text-xs leading-relaxed text-slate-600">
          <summary className="cursor-pointer py-2">
            案例背景与来源说明 <span className="ml-2">已答 {completedDecisionPoints} / {totalDecisionPoints} 题</span>
          </summary>
          <div className="mb-3 space-y-2 rounded-xl bg-slate-50 p-3">
            <div className="flex flex-wrap items-center gap-2">
              <ModalityPill modality={item.modality} />
              <ProvenanceBadge tag={item.scenarioProvenance} />
              <VerificationBadge status={item.verificationStatus} date={item.lastVerified} />
            </div>
            <p>{item.titleEn}</p>
            <p className="text-sm">{item.subtitleZh}</p>
            <p>{item.scenarioDisclaimerZh}</p>
          </div>
        </details>
        <nav id="lesson-steps" aria-label="案例学习步骤" className="grid grid-cols-5 gap-1 sm:gap-2">
          {steps.map(({ label }, index) => (
            <button key={index} aria-current={act === index + 1 ? 'step' : undefined}
              onClick={() => onActChange(index + 1)}
              className={`flex min-h-11 flex-col items-center justify-center rounded-lg py-1 text-xs font-semibold sm:flex-row sm:gap-2 sm:text-sm ${
                act === index + 1 ? 'bg-[#0b57d0] text-white' : 'bg-[#f0f4f9] text-[#444746] hover:bg-[#e8f0fe]'
              }`}>
              <span className="font-mono">{index + 1}</span>{label}
            </button>
          ))}
        </nav>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-x-2 text-sm leading-relaxed">
          <p id="step-guide" aria-live="polite">{steps[act - 1].guide}</p>
          {act === 3 && (
            <button className="min-h-9 font-semibold text-[#0b57d0] hover:underline" onClick={() => focusLessonSection('lesson-exercises')}>
              查看 {item.act3Quantitative.guidedExperimentsZh.length} 组练习 ↓
            </button>
          )}
        </div>
      </section>

      {/* ACT 1: THE TRIGGER + FULL-LIFECYCLE CASCADE MAP */}
      {act === 1 && (
        <div className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-900 px-5 py-3 text-white">
                <div className="flex items-center gap-2 text-xs font-semibold">
                  <FileText className="h-4 w-4 text-sky-400" />
                  <span>
                    {item.act1Trigger.artifactType === 'EMAIL' && 'Internal Pharma Email'}
                    {item.act1Trigger.artifactType === 'FDA_IR' && 'FDA Information Request / Feedback'}
                    {item.act1Trigger.artifactType === 'EOP2_MINUTES' && 'FDA Preliminary Written Responses'}
                    {item.act1Trigger.artifactType === 'TEAM_DECK' && 'Global Development Team Slide'}
                  </span>
                </div>
                <span className="rounded-full bg-rose-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-rose-200 ring-1 ring-rose-400/30">
                  {item.act1Trigger.urgencyTag}
                </span>
              </div>

              <div className="space-y-1.5 border-b border-slate-100 bg-slate-50 px-5 py-3 text-xs">
                <div>
                  <span className="font-semibold text-slate-500">From: </span>
                  <span className="font-medium text-slate-800">{item.act1Trigger.sender}</span>
                </div>
                <div>
                  <span className="font-semibold text-slate-500">To: </span>
                  <span className="text-slate-700">{item.act1Trigger.recipient}</span>
                </div>
                <div>
                  <span className="font-semibold text-slate-500">Subject: </span>
                  <span className="font-bold text-slate-900">{item.act1Trigger.subject}</span>
                </div>
                <div className="font-mono text-[11px] text-slate-500">
                  {item.act1Trigger.timestamp}
                </div>
              </div>

              <div className="whitespace-pre-line px-5 py-4 font-sans text-sm leading-relaxed text-slate-800">
                {item.act1Trigger.bodyEn}
              </div>
            </div>

            <div className="rounded-2xl border border-pharma-200 bg-pharma-50/60 p-5">
              <h3 className="text-sm font-bold text-pharma-950">中文场景导读与核心矛盾</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-700">
                {item.act1Trigger.walkthroughZh}
              </p>
            </div>
          </div>

          <div className="space-y-4 lg:col-span-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                项目分子档案 (Asset Profile)
              </h3>
              <dl className="mt-3 divide-y divide-slate-100">
                {item.act1Trigger.assetProfile.map((row) => (
                  <div key={row.label} className="py-2.5">
                    <dt className="text-[11px] font-semibold text-slate-500">{row.label}</dt>
                    <dd className="mt-0.5 text-xs font-medium text-slate-900">{row.value}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                本案例核心学习目标
              </h3>
              <ul className="mt-3 space-y-2 text-xs leading-relaxed text-slate-700">
                {item.learningObjectivesZh.map((obj, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-pharma-100 font-mono text-[10px] font-bold text-pharma-700">
                      {idx + 1}
                    </span>
                    <span>{obj}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          </div>

          {dossier && (
            <ProgramCascadeMap
              dossier={dossier}
              onJumpToIssueDecision={issId => onActChange(2, issId)}
            />
          )}
        </div>
      )}

      {/* ACT 2: STAKEHOLDERS & DECISION */}
      {act === 2 && (
        <div className="space-y-6">
          {earlierAnswers > 0 && <p className="text-sm text-slate-700">
            {earlierAnswers} 道题已更新，请按新版作答。原首答记录保留。
          </p>}
          {/* Stakeholder Consultation Room */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  第一步：跨部门听证室（阅读各方原始发言与立场上报）
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  默认开启<strong>盲审实战模式</strong>：提交最终拍板前隐藏各方“潜台词与专业盲区”，还原真实会议现场。
                </p>
              </div>
              {!decisionLocked && (
                <button
                  onClick={() => setShowBlindSpotsEarly((v) => !v)}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-100"
                >
                  {showBlindSpotsEarly ? '隐藏盲区提示' : '临时查看部门盲区提示'}
                </button>
              )}
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              {item.act2Decision.stakeholders.map((st, idx) => (
                <button
                  key={st.group}
                  onClick={() => setSelectedStakeholderIdx(idx)}
                  className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                    selectedStakeholderIdx === idx
                      ? 'border-pharma-600 bg-pharma-50 text-pharma-800 shadow-sm'
                      : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-white'
                  }`}
                >
                  {st.group}
                </button>
              ))}
            </div>

            {(() => {
              const st = item.act2Decision.stakeholders[selectedStakeholderIdx] ?? item.act2Decision.stakeholders[0];
              return (
                <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/70 p-5">
                  <div className="text-xs font-bold text-pharma-700">
                    {st.personaTitle} · {st.group}
                  </div>
                  <blockquote className="mt-2 border-l-4 border-pharma-400 bg-white p-3.5 text-sm italic leading-relaxed text-slate-800">
                    "{st.quoteEn}"
                  </blockquote>
                  {(decisionLocked || showBlindSpotsEarly) ? (
                    <>
                      <p className="mt-3 text-xs leading-relaxed text-slate-700">
                        <strong>潜台词解析：</strong>
                        {st.subtextZh}
                      </p>
                      <div className="mt-3 grid gap-3 sm:grid-cols-2">
                        <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-3 text-xs text-emerald-900">
                          <div className="font-bold">合理关切 (Valid Concern)</div>
                          <p className="mt-1 leading-relaxed">{st.validConcernZh}</p>
                        </div>
                        <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900">
                          <div className="font-bold">专业盲区 (Blind Spot)</div>
                          <p className="mt-1 leading-relaxed">{st.blindSpotZh}</p>
                        </div>
                      </div>
                    </>
                  ) : (
                    <p className="mt-2.5 text-[11px] text-slate-500">
                      🔒 潜台词与专业盲区解析将在你提交战略决策后自动解锁（可点击右上角手动提前查阅）。
                    </p>
                  )}
                </div>
              );
            })()}
          </div>

          {/* Decision Point */}
          <div id="decision-main" tabIndex={-1} className="scroll-mt-36 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-base font-bold text-slate-900">第二步：做出你的战略决策</h2>
            <p className="mt-1 text-sm text-slate-600">{item.act2Decision.promptZh}</p>

            <div className="mt-4 grid gap-3">
              {mainOptions.map((opt) => {
                const chosen = selectedOptionId === opt.id;
                const cleanLabel = visibleOptionLabel(opt.label);
                const verdictStyle =
                  opt.verdict === 'OPTIMAL'
                    ? 'border-emerald-400 bg-emerald-50/50'
                    : opt.verdict === 'SUBOPTIMAL'
                    ? 'border-amber-400 bg-amber-50/50'
                    : 'border-rose-400 bg-rose-50/50';
                return (
                  <button
                    key={opt.id}
                    aria-pressed={chosen}
                    onClick={() => setSelectedOptionId(opt.id)}
                    className={`rounded-xl border p-4 text-left transition ${
                      decisionLocked
                        ? chosen
                          ? `${verdictStyle} ring-2 ring-offset-1 ring-pharma-500/30`
                          : opt.verdict === 'OPTIMAL'
                          ? 'border-emerald-300 bg-emerald-50/30'
                          : 'border-slate-200 bg-white opacity-85 hover:opacity-100'
                        : chosen
                        ? 'border-pharma-600 bg-pharma-50/80 ring-2 ring-pharma-500/25'
                        : 'border-slate-200 bg-white hover:border-pharma-300 hover:bg-slate-50/70'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-bold text-slate-900">{cleanLabel}</span>
                      {decisionLocked && savedCaseDecision.main?.optionId === opt.id && (
                        <span className="text-xs font-semibold text-pharma-800">你的提交</span>
                      )}
                      {decisionLocked && (
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            opt.verdict === 'OPTIMAL'
                              ? 'bg-emerald-600 text-white'
                              : opt.verdict === 'SUBOPTIMAL'
                              ? 'bg-amber-600 text-white'
                              : 'bg-rose-600 text-white'
                          }`}
                        >
                          {opt.verdict === 'OPTIMAL' && '✓ 本题最优 (OPTIMAL)'}
                          {opt.verdict === 'SUBOPTIMAL' && '△ 似是而非 / 次优 (SUBOPTIMAL)'}
                          {opt.verdict === 'HIGH_RISK' && '✕ 高监管/科学风险 (HIGH RISK)'}
                        </span>
                      )}
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{opt.summaryZh}</p>
                  </button>
                );
              })}
            </div>

            {!decisionLocked && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 p-3.5 border border-slate-200">
                <span className="text-xs text-slate-600">
                  {selectedOption
                    ? `已暂选「${visibleOptionLabel(selectedOption.label).slice(0, 32)}...」，点击右侧按钮正式锁定并揭晓专家盲审结果。`
                    : '请先审慎阅读全部 4 个备选方案并点选你的战略决策（点击前不会剧透对错）。'}
                </span>
                <button
                  disabled={!selectedOption}
                  onClick={() => {
                    setDecisionLocked(true);
                    if (selectedOption) {
                      onRecordMainDecision?.(item.id, selectedOption.id, selectedOption.verdict);
                    }
                  }}
                  className={`rounded-xl px-5 py-2.5 text-xs font-bold transition ${
                    selectedOption
                      ? 'bg-pharma-700 text-white shadow-sm hover:bg-pharma-800'
                      : 'cursor-not-allowed bg-slate-200 text-slate-400'
                  }`}
                >
                  🔒 确认提交决策并揭晓评审
                </button>
              </div>
            )}

            {decisionLocked && (
              <div className="mt-3 flex flex-wrap items-center gap-3 text-xs">
                <button className="rounded-full border border-blue-300 px-4 py-2 font-bold text-blue-800" onClick={() => {
                  setSelectedOptionId(null);
                  setDecisionLocked(false);
                  setShowBlindSpotsEarly(false);
                }}>重新作答主决策</button>
                <span>提交后更新最近成绩，保留首次结果。查看其他选项不会改变成绩。</span>
              </div>
            )}
            {decisionLocked && selectedOption && (
              <div className="mt-5 rounded-xl border border-slate-200 bg-slate-900 p-5 text-slate-100">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-bold text-white">
                    {selectedOption.verdict === 'OPTIMAL' ? (
                      <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                    ) : (
                      <AlertTriangle className="h-5 w-5 text-amber-400" />
                    )}
                    深度评估复盘：{visibleOptionLabel(selectedOption.label)}
                  </div>
                  <span className="text-[11px] text-slate-400">
                    提示：点击上方任意其他方案即可逐一对比为什么其余备选暗藏陷阱
                  </span>
                </div>
                <div className="mt-3 grid gap-3 sm:grid-cols-3 text-xs leading-relaxed">
                  <div className="rounded-lg bg-white/10 p-3">
                    <div className="font-bold text-sky-300">FDA 监管评估</div>
                    <p className="mt-1 text-slate-200">{selectedOption.regulatoryRiskZh}</p>
                  </div>
                  <div className="rounded-lg bg-white/10 p-3">
                    <div className="font-bold text-emerald-300">科学定量剖析</div>
                    <p className="mt-1 text-slate-200">{selectedOption.scientificCritiqueZh}</p>
                  </div>
                  <div className="rounded-lg bg-white/10 p-3">
                    <div className="font-bold text-amber-300">跨部门落地影响</div>
                    <p className="mt-1 text-slate-200">{selectedOption.crossFunctionalImpactZh}</p>
                  </div>
                </div>
              </div>
            )}
          </div>

          {dossier && (
            <MultiIssueDecisionWorkbench
              dossier={dossier}
              activeIssueId={initialQuestion ?? ''}
              onSelectIssue={issId => onActChange(2, issId)}
              selections={issueSelections}
              locked={issueLocked}
              onChooseOption={(issId, optId) =>
                setIssueSelections((prev) => ({ ...prev, [issId]: optId }))
              }
              onRetryIssue={(issId) => {
                setIssueLocked(prev => ({ ...prev, [issId]: false }));
                setIssueSelections(prev => ({ ...prev, [issId]: '' }));
              }}
              onLockIssue={(issId) => {
                setIssueLocked((prev) => ({ ...prev, [issId]: true }));
                const chosenOptId = issueSelections[issId];
                const issue = dossier.lifecycleIssues.find((x) => x.issueId === issId);
                const chosenOpt = issue?.miniDecision.options.find((o) => o.id === chosenOptId);
                if (chosenOpt) {
                  onRecordMiniDecision?.(item.id, issId, chosenOpt.id, chosenOpt.verdict);
                }
              }}
            />
          )}
        </div>
      )}

      {/* ACT 3: INTERACTIVE SIMULATOR, FORMULAS & CODE */}
      {act === 3 && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 id="lesson-simulator" tabIndex={-1} className="scroll-mt-24 text-base font-bold text-slate-900">
                  {item.act3Quantitative.simulatorTitleZh}
                </h2>
                <p className="text-xs text-slate-500">
                  模拟值取决于本案设定。数值对照只覆盖测试脚本列出的输入与输出。
                </p>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
                <ShieldCheck className="h-3.5 w-3.5" />
                教学模拟
              </span>
            </div>
            <SimulatorHost
              key={simulatorVersion}
              type={item.act3Quantitative.simulatorType}
              preset={item.act3Quantitative.simulatorPreset}
              caseId={item.id}
            />
          </div>

          {/* Guided Experiments */}
          <div className="grid gap-4 md:grid-cols-2">
            <div className="col-span-full flex items-center justify-between">
              <h2 id="lesson-exercises" tabIndex={-1} className="scroll-mt-24 text-base font-bold">引导练习</h2>
              <button onClick={() => focusLessonSection('lesson-simulator')} className="min-h-10 text-sm font-semibold text-[#0b57d0] hover:underline">
                回到模拟器 ↑
              </button>
            </div>
            {item.act3Quantitative.guidedExperimentsZh.map(exp => (
              <GuidedExercise key={exp.task.id} title={exp.title} task={exp.task} takeaway={exp.takeawayZh}
                onReset={() => {
                  setSimulatorVersion(version => version + 1);
                  focusLessonSection('lesson-simulator');
                }}
              />
            ))}
          </div>

          {dossier && <MiddStrategyMatrixPanel dossier={dossier} />}

          {/* Mathematical Formulas (KaTeX) */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="text-sm font-bold text-slate-900">核心定量公式推导与量纲说明</h3>
            <div className="mt-4 space-y-4">
              {item.act3Quantitative.formulas.map((f, idx) => (
                <div key={idx} className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                  <div className="text-xs font-bold text-slate-800">{f.title}</div>
                  <div className="my-2 rounded-lg bg-white px-4 py-2 ring-1 ring-slate-200/70">
                    <MathFormula latex={f.latex} />
                  </div>
                  <ul className="mt-2 space-y-1 text-xs text-slate-600">
                    {f.variablesZh.map((v, vi) => (
                      <li key={vi}>• {v}</li>
                    ))}
                  </ul>
                  <p className="mt-2 text-xs font-medium text-pharma-800">
                    物理/药理意义：{f.interpretationZh}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Code2 className="h-4 w-4 text-pharma-600" />
              课件代码与运行条件
            </h3>
            {item.act3Quantitative.codeSnippets.map((snippet, index) => (
              <CourseArtifactCard
                key={`${item.id}-${index}`}
                caseId={item.id}
                index={index}
                snippet={snippet}
              />
            ))}
          </section>
        </div>
      )}

      {/* ACT 4: REGULATORY RESOLUTION & VERIFIED PRECEDENTS */}
      {act === 4 && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-base font-bold text-slate-900">权威监管解题总览</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-700">
              {item.act4Resolution.executiveSummaryZh}
            </p>

            <div className="mt-5 grid gap-4 md:grid-cols-3">
              {item.act4Resolution.stepByStepStrategyZh.map((st, idx) => (
                <div key={idx} className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <div className="text-xs font-bold text-pharma-800">{st.stepTitle}</div>
                  <p className="mt-2 text-xs leading-relaxed text-slate-700">{st.detailZh}</p>
                  <div className="mt-3 rounded-lg bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-800 ring-1 ring-slate-200">
                    关键交付物：{st.deliverable}
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50/70 p-4">
              <div className="text-xs font-bold text-amber-900">FDA 真实审评博弈与监管动态解析</div>
              <p className="mt-1.5 text-xs leading-relaxed text-amber-950">
                {item.act4Resolution.fdaNegotiationDynamicsZh}
              </p>
            </div>
          </div>

          {dossier && <RegulatoryPushbackQAPanel dossier={dossier} />}

          {references === 'error' && (
            <ResourceRecovery message="关联资料加载失败，本课内容仍可阅读。"
              retry={refRetries < 2 ? () => setRefRetries(r => r + 1) : undefined} />
          )}
          {references === 'loading' && <p role="status">正在加载关联资料…</p>}
          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <h3 className="text-sm font-bold">本案引文与适用范围</h3>
            <p className="mt-2 text-xs">文献用于理解背景。项目对话和决策均为教学材料，不能作为监管原话引用。</p>
            <GuidanceSources citations={item.citations} />
          </section>
          <div className="space-y-4">
            <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <BookOpen className="h-4 w-4 text-blue-600" />
              关联审评与历史先例
            </h3>
            {relatedPrecedents.map((p) => (
              <div key={p.id} className="rounded-2xl border border-blue-200 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-base font-bold text-slate-900">
                      {p.brandName} ({p.drugName})
                    </span>
                    <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
                      {p.applicationNumber} · {p.applicationNumber.includes('Discontinued') ? `Published ${p.approvalYear}` : p.approvalYear}
                    </span>
                    <ProvenanceBadge tag={p.provenanceTag} />
                  </div>
                  <VerificationBadge status={p.verificationStatus} date={p.lastVerified} />
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Sponsor: {p.sponsor} · Approved Regimen: <strong>{p.approvedRegimen}</strong>
                </p>

                <div className="mt-4 grid gap-3 md:grid-cols-3 text-xs leading-relaxed">
                  <div className="rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200/70">
                    <div className="font-bold text-slate-800">申办方主张 (Sponsor Position)</div>
                    <p className="mt-1 text-slate-600">{p.sponsorPositionZh}</p>
                  </div>
                  <div className="rounded-xl bg-rose-50/60 p-3 ring-1 ring-rose-200/70">
                    <div className="font-bold text-rose-900">FDA 审评挑战 (FDA Challenge)</div>
                    <p className="mt-1 text-rose-950/85">{p.fdaChallengeZh}</p>
                  </div>
                  <div className="rounded-xl bg-emerald-50/60 p-3 ring-1 ring-emerald-200/70">
                    <div className="font-bold text-emerald-900">最终监管结局 (Resolution)</div>
                    <p className="mt-1 text-emerald-950/85">{p.regulatoryResolutionZh}</p>
                  </div>
                </div>

                <div className="mt-3 grid gap-2 sm:grid-cols-3">
                  {p.keyQuantitativeFacts.map((qf, idx) => (
                    <div key={idx} className="rounded-lg border border-slate-200 bg-slate-50/50 p-2.5 text-xs">
                      <div className="text-[11px] font-semibold text-slate-500">{qf.parameter}</div>
                      <div className="mt-0.5 font-mono font-bold text-pharma-800">{qf.value}</div>
                      <div className="mt-0.5 text-[11px] text-slate-500">{qf.context}</div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* Linked Official Guidances & Citations */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="text-sm font-bold text-slate-900">核心 FDA / ICH 指南依据与一手引用</h3>
            <div className="mt-3 grid gap-3 md:grid-cols-2">
              {relatedGuidances.map((g) => (
                <div key={g.id} className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-pharma-700">{g.code}</span>
                    <span className="rounded bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-600 ring-1 ring-slate-200">
                      {g.status} · {g.effectiveDate}
                    </span>
                  </div>
                  <div className="mt-1 text-xs font-bold text-slate-900">{g.titleZh}</div>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-600">{g.summaryZh}</p>
                  <GuidanceSources citations={g.citations} />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ACT 5: CROSS-FUNCTIONAL PLAYBOOK, STUDY BLUEPRINT & WORKPLACE TEMPLATE */}
      {act === 5 && (
        <div className="space-y-6">
          {hasAssignment(item.id) && (
            <React.Suspense fallback={<p role="status">正在载入专题独立作业…</p>}>
              <AssignmentStudio key={item.id} id={item.id} />
            </React.Suspense>
          )}
          {dossier && <StudyDesignBlueprintPanel dossier={dossier} />}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-base font-bold text-slate-900">
              跨部门沟通与谈判实战话术（How to Talk to Functional Partners）
            </h2>
            <div className="mt-4 space-y-4">
              {item.act5Playbook.talkingPoints.map((tp, idx) => (
                <div key={idx} className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-md bg-pharma-700 px-2.5 py-1 text-xs font-bold text-white">
                      对象：{tp.group}
                    </span>
                    <span className="text-xs font-semibold text-slate-700">
                      核心目标：{tp.objectiveZh}
                    </span>
                  </div>
                  <blockquote className="mt-3 rounded-lg border-l-4 border-emerald-500 bg-white p-3.5 text-xs leading-relaxed text-slate-800">
                    "{tp.whatToSayEn}"
                  </blockquote>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2 text-xs">
                    <div className="rounded-lg bg-emerald-50/70 p-2.5 text-emerald-900">
                      <strong>为什么有效：</strong>
                      {tp.whyItWorksZh}
                    </div>
                    <div className="rounded-lg bg-rose-50/70 p-2.5 text-rose-900">
                      <strong>避坑警示：</strong>
                      {tp.pitfallToAvoidZh}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Copyable Workplace Template */}
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-900 px-5 py-3 text-white">
              <div>
                <div className="text-xs font-bold text-sky-300">
                  {item.act5Playbook.workplaceTemplate.templateType}
                </div>
                <div className="text-sm font-bold">{item.act5Playbook.workplaceTemplate.title}</div>
              </div>
              <button
                onClick={() =>
                  handleCopy('tpl', item.act5Playbook.workplaceTemplate.contentEn)
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-sky-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-800"
              >
                {copiedId === 'tpl' ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    已复制到剪贴板
                  </>
                ) : (
                  <>
                    <Clipboard className="h-3.5 w-3.5" />
                    一键复制英文工作模板
                  </>
                )}
              </button>
            </div>
            <pre className="whitespace-pre-wrap bg-slate-50 p-5 font-mono text-xs leading-relaxed text-slate-800">
              {item.act5Playbook.workplaceTemplate.contentEn}
            </pre>
            <div className="border-t border-slate-200 bg-pharma-50/50 px-5 py-3 text-xs text-slate-700">
              <strong>使用说明：</strong>
              {item.act5Playbook.workplaceTemplate.usageNotesZh}
            </div>
          </div>
        </div>
      )}

      {/* Bottom Prev/Next Act Navigation */}
      <div className="flex items-center justify-between border-t border-slate-200 pt-4">
        <button
          disabled={act <= 1}
          onClick={() => onActChange(act - 1)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          上一幕
        </button>

        {act < 5 ? (
          <button
            onClick={() => onActChange(act + 1)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-pharma-700 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-pharma-600"
          >
            下一步 · {steps[act].label}
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        ) : (
          <button
            onClick={() => {
              if (!isCompleted) onToggleComplete(item.id);
              if (nextId) onSelectCase(nextId);
              else onBackToMap();
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-emerald-800"
          >
            <CheckCircle2 className="h-4 w-4" />
            {nextId ? `完成并学习 ${nextId}` : '完成并返回案例库'}
          </button>
        )}
      </div>
    </div>
  );
};
