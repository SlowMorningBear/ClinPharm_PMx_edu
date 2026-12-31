import { useLanguage, useText } from '@web/i18n';
import { useLocalized } from '@web/i18n/content';
import { CopyButton } from '@web/components/CopyButton';
import { currentDecisions } from '@web/utils/learningProfile';
import { shuffledOptions, visibleOptionLabel } from '@web/utils/assessment';
import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Code2,
  ExternalLink,
  FileText,
  ShieldCheck,
} from 'lucide-react';
import type { CaseModule, Guidance, Precedent } from '@library/schema/schemas';
import { CASE_SUMMARIES } from '@web/data/libraryMeta';
import { loadCaseById, loadGuidances, loadPrecedents } from '@web/data/libraryLoader';
import { CURRICULUM_TRACKS, nextLessonId } from '@web/data/curriculumTracks';
import { GuidanceStatus, ModalityPill, ProvenanceBadge, VerificationBadge } from '@web/components/Badges';
import { ResourceRecovery } from '@web/components/ResourceRecovery';
import { FormulaText, MathFormula } from '@web/components/MathFormula';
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

const lessonSteps = (t: ReturnType<typeof useText>) => [
  { label: t('读案例', 'Read'), guide: t('先读项目来信或会议材料，找出团队必须解决的问题。', 'Read the project brief and identify the decision the team needs to make.') },
  { label: t('做判断', 'Decide'), guide: t('先独立选择方案，锁定后再对照反馈，复盘每个议题。', 'Choose an option, submit your decision and review the feedback for each issue.') },
  { label: t('跑模拟', 'Model'), guide: t('按练习步骤调整参数，再把模拟结果填回练习。', 'Adjust the parameters as instructed, then enter the results in the exercises.') },
  { label: t('查证据', 'Review'), guide: t('对照申办方与审评方的观点，核查引文和适用范围。', 'Compare the sponsor’s and reviewer’s views. Check what the sources support.') },
  { label: t('做应用', 'Apply'), guide: t('用本案证据写出建议，再与沟通话术和工作模板对照。', 'Use the evidence to draft your recommendation, then compare it with the examples.') },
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
  const language = useLanguage();
  const t = useText();
  const summaries = useLocalized(CASE_SUMMARIES);
  const tracks = useLocalized(CURRICULUM_TRACKS);
  const lessonTitles = useMemo(() => new Map(summaries.map(c => [c.id, c.titleZh])), [summaries]);
  const [rawCase, setItem] = useState<CaseModule | null>(null);
  const [rawGuidances, setGuidancesList] = useState<Guidance[]>([]);
  const [rawPrecedents, setPrecedentsList] = useState<Precedent[]>([]);

  const item = useLocalized(rawCase);
  const guidancesList = useLocalized(rawGuidances);
  const precedentsList = useLocalized(rawPrecedents);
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
    if (act !== 4 || !rawCase) return;
    let active = true;
    setReferences('loading');
    Promise.all([loadGuidances(), loadPrecedents()]).then(([g, p]) => {
      if (!active) return;
      setGuidancesList(g);
      setPrecedentsList(p);
      setReferences('ready');
    }, () => { if (active) setReferences('error'); });
    return () => { active = false; };
  }, [act, rawCase, refRetries]);

  const savedCaseDecision = currentDecisions(caseId, history);
  const earlierAnswers = Number(!!history?.main && !savedCaseDecision.main) +
    Object.keys(history?.mini ?? {}).length - Object.keys(savedCaseDecision.mini).length;
  // Shuffle identities once per source lesson. Changing language must not move or reveal choices.
  const optionOrder = useMemo(
    () => shuffledOptions(rawCase?.act2Decision.options.map(option => option.id) ?? []),
    [rawCase],
  );
  const [selectedStakeholderIdx, setSelectedStakeholderIdx] = useState<number>(0);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(
    savedCaseDecision?.main?.optionId ?? null
  );
  const [decisionLocked, setDecisionLocked] = useState<boolean>(
    Boolean(savedCaseDecision?.main)
  );
  const [showBlindSpotsEarly, setShowBlindSpotsEarly] = useState<boolean>(false);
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
    if (!rawCase || act === previousAct.current) return;
    previousAct.current = act;
    if (!initialQuestion) {
      document.querySelector<HTMLButtonElement>('#lesson-steps [aria-current="step"]')?.focus({ preventScroll: true });
      window.scrollTo({ top: 0 });
    }
  }, [act, rawCase, initialQuestion]);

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
    if (!initialQuestion || act !== 2 || rawCase?.id !== caseId) return;
    // The URL selects the panel during render, so its focus target already exists.
    focusLessonSection('decision-' + initialQuestion);
  }, [initialQuestion, act, caseId, rawCase]);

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

  if (caseFailed) return <ResourceRecovery message={t(`案例 ${caseId} 加载失败。`, `Could not load case ${caseId}.`)}
    retry={caseRetries < 2 ? () => setCaseRetries(n => n + 1) : undefined} />;

  if (!item) {
    return (
      <div className="flex min-h-[300px] items-center justify-center rounded-2xl border border-slate-200 bg-white p-8 text-xs font-semibold text-slate-500 shadow-sm">
        {t(`正在按需加载实战案例 ${caseId} 全周期项目档案与定量引擎...`, `Loading case ${caseId} and its model…`)}
      </div>
    );
  }

  const mainOptions = optionOrder.map(id => item.act2Decision.options.find(option => option.id === id)!);
  const dossier = item.programDossier;
  const totalDecisionPoints = 1 + (dossier?.lifecycleIssues.length ?? 0);
  const completedDecisionPoints =
    (decisionLocked ? 1 : 0) +
    (dossier?.lifecycleIssues.filter((i) => issueLocked[i.issueId]).length ?? 0);

  const isCompleted = completedCaseIds.includes(item.id);
  const selectedOption = item.act2Decision.options.find((o) => o.id === selectedOptionId);

  const nextId = nextLessonId(completedCaseIds, item.id);
  const acts = lessonSteps(t);
  const steps = hasAssignment(item.id)
    ? [...acts.slice(0, 4), { label: t('写作业', 'Submit'), guide: t('独立作答并锁定，下载作品后再对照参考答案。', 'Lock and download your answers before opening the answer key.') }]
    : acts;

  return (
    <div className="space-y-4 [overflow-wrap:anywhere]">
      <div className="flex items-center justify-between gap-2">
        <button onClick={onBackToMap} aria-label={t('返回分类案例库', 'Back to cases')}
          className="inline-flex min-h-10 shrink-0 items-center gap-1 px-1 text-sm font-medium text-[#0b57d0] hover:underline">
          <ArrowLeft className="h-4 w-4" /> {t('案例库', 'Cases')}
        </button>
        <select value={item.id} onChange={e => onSelectCase(e.target.value)} aria-label={t('快速切换案例', 'Switch case')}
          className="min-h-10 min-w-0 max-w-md truncate rounded-lg border border-slate-200 bg-white px-2 text-sm">
          {tracks.map(track => (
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
            {item.scenarioProvenance === 'ILLUSTRATIVE_COMPOSITE_SCENARIO' ? t('虚构教学情景', 'Fictional scenario') : t('教学案例', 'Teaching case')}
          </span>
          <div className="flex min-w-0 flex-wrap items-center gap-1 text-xs">
            <CopyButton compact link label={t('复制直达链接', 'Copy direct link')} success={t('已复制直达链接', 'Direct link copied')}
              text={buildAbsoluteShareUrl({ tab: 'studio', caseId: item.id, act, question: initialQuestion })}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full text-slate-600 hover:bg-slate-50" />
            <button onClick={() => onToggleComplete(item.id)} aria-pressed={isCompleted}
              className="inline-flex min-h-10 items-center gap-1 rounded-lg px-1 font-semibold text-[#0b57d0] hover:bg-slate-50">
              <CheckCircle2 className="h-4 w-4" />{isCompleted ? t('已完成', 'Completed') : t('标记完成', 'Mark complete')}
            </button>
          </div>
        </div>
        <h1 className="text-base font-bold leading-snug text-slate-900 sm:text-xl">{item.titleZh}</h1>
        <details id="case-context" className="my-1 text-xs leading-relaxed text-slate-600">
          <summary className="cursor-pointer py-2">
            {t('案例背景与来源说明', 'Case background and sources')} <span className="ml-2">{t(`已答 ${completedDecisionPoints} / ${totalDecisionPoints} 题`, `${completedDecisionPoints} of ${totalDecisionPoints} answered`)}</span>
          </summary>
          <div className="mb-3 space-y-2 rounded-xl bg-slate-50 p-3">
            <div className="flex flex-wrap items-center gap-2">
              <ModalityPill modality={item.modality} />
              <ProvenanceBadge tag={item.scenarioProvenance} />
              <VerificationBadge status={item.verificationStatus} date={item.lastVerified} />
            </div>
            {language === 'zh' && <p>{item.titleEn}</p>}
            <p className="text-sm">{item.subtitleZh}</p>
            <p>{item.scenarioDisclaimerZh}</p>
          </div>
        </details>
        <nav id="lesson-steps" aria-label={t('案例学习步骤', 'Case steps')} className="grid grid-cols-5 gap-1 sm:gap-2">
          {steps.map(({ label }, index) => (
            <button key={index} aria-current={act === index + 1 ? 'step' : undefined}
              onClick={() => onActChange(index + 1)}
              className={`flex min-h-11 flex-col items-center justify-center rounded-lg py-1 text-[11px] font-semibold min-[360px]:text-xs sm:flex-row sm:gap-2 sm:text-sm ${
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
              {t(`查看 ${item.act3Quantitative.guidedExperimentsZh.length} 组练习 ↓`, `View ${item.act3Quantitative.guidedExperimentsZh.length} exercises ↓`)}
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
              <h3 className="text-sm font-bold text-pharma-950">{t('中文场景导读与核心矛盾', 'The key question')}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-700">
                {item.act1Trigger.walkthroughZh}
              </p>
            </div>
          </div>

          <div className="space-y-4 lg:col-span-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                {t('项目分子档案 (Asset Profile)', 'Drug profile')}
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
                {t('本案例核心学习目标', 'Learning objectives')}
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
            {t(`${earlierAnswers} 道题已更新，请按新版作答。原首答记录保留。`, `Updated questions (${earlierAnswers}). Answer them again to update your score. Your first attempts are saved.`)}
          </p>}
          {/* Stakeholder Consultation Room */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {t('第一步　比较各部门的模拟发言', '1. Compare team perspectives')}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  {t('先读各方立场，判断还有哪些证据不足。', 'Read these simulated statements. Where is the evidence incomplete?')}
                </p>
              </div>
              {!decisionLocked && (
                <button
                  onClick={() => setShowBlindSpotsEarly((v) => !v)}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-100"
                >
                  {showBlindSpotsEarly ? t('隐藏盲区提示', 'Hide hints') : t('临时查看部门盲区提示', 'Show team blind spots')}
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
                        <strong>{t('潜台词解析：', 'Underlying concern · ')}</strong>
                        {st.subtextZh}
                      </p>
                      <div className="mt-3 grid gap-3 sm:grid-cols-2">
                        <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-3 text-xs text-emerald-900">
                          <div className="font-bold">{t('合理关切 (Valid Concern)', 'Valid concern')}</div>
                          <p className="mt-1 leading-relaxed">{st.validConcernZh}</p>
                        </div>
                        <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900">
                          <div className="font-bold">{t('专业盲区 (Blind Spot)', 'Blind spot')}</div>
                          <p className="mt-1 leading-relaxed">{st.blindSpotZh}</p>
                        </div>
                      </div>
                    </>
                  ) : (
                    <p className="mt-2.5 text-[11px] text-slate-500">
                      {t('提交后自动显示分析，也可提前查看部门盲区。', 'See the analysis after submitting, or reveal hints now.')}
                    </p>
                  )}
                </div>
              );
            })()}
          </div>

          {/* Decision Point */}
          <div id="decision-main" tabIndex={-1} className="scroll-mt-36 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-base font-bold text-slate-900">{t('第二步　做出你的战略决策', '2. Make your decision')}</h2>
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
                        <span className="text-xs font-semibold text-pharma-800">{t('你的提交', 'Your answer')}</span>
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
                          {opt.verdict === 'OPTIMAL' && t('✓ 本题最优 (OPTIMAL)', '✓ Best choice')}
                          {opt.verdict === 'SUBOPTIMAL' && t('△ 似是而非 / 次优 (SUBOPTIMAL)', '△ Suboptimal')}
                          {opt.verdict === 'HIGH_RISK' && t('✕ 高监管/科学风险 (HIGH RISK)', '✕ High risk')}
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
                    ? t(`已暂选「${visibleOptionLabel(selectedOption.label).slice(0, 32)}...」，点击右侧按钮正式锁定并揭晓专家盲审结果。`, 'Choice selected. Submit it to reveal the review.')
                    : t('请先审慎阅读全部 4 个备选方案并点选你的战略决策（点击前不会剧透对错）。', 'Read all four options before choosing one. Feedback appears after you submit.')}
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
                  {t('🔒 确认提交决策并揭晓评审', 'Submit and see feedback')}
                </button>
              </div>
            )}

            {decisionLocked && (
              <div className="mt-3 flex flex-wrap items-center gap-3 text-xs">
                <button className="rounded-full border border-blue-300 px-4 py-2 font-bold text-blue-800" onClick={() => {
                  setSelectedOptionId(null);
                  setDecisionLocked(false);
                  setShowBlindSpotsEarly(false);
                }}>{t('重新作答主决策', 'Retry main question')}</button>
                <span>{t('提交后更新最近成绩，保留首次结果。查看其他选项不会改变成绩。', 'Submitting updates your latest score. Your first result is saved. Comparing options does not change your score.')}</span>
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
                    {t('深度评估复盘：', 'Review · ')}{visibleOptionLabel(selectedOption.label)}
                  </div>
                  <span className="text-[11px] text-slate-400">
                    {t('提示：点击上方任意其他方案即可逐一对比为什么其余备选暗藏陷阱', 'Select any option above to compare the reasoning.')}
                  </span>
                </div>
                <div className="mt-3 grid gap-3 sm:grid-cols-3 text-xs leading-relaxed">
                  <div className="rounded-lg bg-white/10 p-3">
                    <div className="font-bold text-sky-300">{t('FDA 监管评估', 'FDA review considerations')}</div>
                    <p className="mt-1 text-slate-200">{selectedOption.regulatoryRiskZh}</p>
                  </div>
                  <div className="rounded-lg bg-white/10 p-3">
                    <div className="font-bold text-emerald-300">{t('科学定量剖析', 'Quantitative reasoning')}</div>
                    <p className="mt-1 text-slate-200">{selectedOption.scientificCritiqueZh}</p>
                  </div>
                  <div className="rounded-lg bg-white/10 p-3">
                    <div className="font-bold text-amber-300">{t('跨部门落地影响', 'Impact on the team')}</div>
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
                <h2 id="lesson-simulator" tabIndex={-1} className="scroll-mt-28 text-base font-bold text-slate-900">
                  {item.act3Quantitative.simulatorTitleZh}
                </h2>
                <p className="text-xs text-slate-500">
                  {t('模拟值取决于本案设定。数值对照只覆盖测试脚本列出的输入与输出。', 'Results depend on the case assumptions. Cross-checks cover only the inputs and outputs tested.')}
                </p>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
                <ShieldCheck className="h-3.5 w-3.5" />
                {t('教学模拟', 'Teaching model')}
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
              <h2 id="lesson-exercises" tabIndex={-1} className="scroll-mt-28 text-base font-bold">{t('引导练习', 'Guided exercises')}</h2>
              <button onClick={() => focusLessonSection('lesson-simulator')} className="min-h-10 text-sm font-semibold text-[#0b57d0] hover:underline">
                {t('回到模拟器 ↑', 'Back to simulator ↑')}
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
            <div className="flex flex-wrap items-center justify-between gap-1">
              <h3 className="text-sm font-bold text-slate-900">{t('核心定量公式推导与量纲说明', 'Equations and units')}</h3>
              <span className="text-xs text-slate-500">{t('长公式可横向滚动', 'Scroll long equations horizontally')}</span>
            </div>
            <div className="mt-4 space-y-4">
              {item.act3Quantitative.formulas.map((f, idx) => (
                <div key={idx} className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                  <div className="text-xs font-bold text-slate-800">{f.title}</div>
                  <div className="my-2 rounded-lg bg-white px-4 py-2 ring-1 ring-slate-200/70">
                    <MathFormula latex={f.latex} />
                  </div>
                  <ul className="mt-2 space-y-1 text-xs text-slate-600">
                    {f.variablesZh.map((v, vi) => (
                      <li key={vi} className="relative min-w-0 pl-3">
                        <span aria-hidden="true" className="absolute left-0">•</span>
                        <FormulaText text={v} />
                      </li>
                    ))}
                  </ul>
                  <p className="mt-2 text-xs font-medium text-pharma-800">
                    {t('物理/药理意义　', 'Interpretation · ')}<FormulaText text={f.interpretationZh} />
                  </p>
                </div>
              ))}
            </div>
          </div>

          <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Code2 className="h-4 w-4 text-pharma-600" />
              {t('课件代码与运行条件', 'Code and requirements')}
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
            <h2 className="text-base font-bold text-slate-900">{t('权威监管解题总览', 'Proposed regulatory strategy')}</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-700">
              {item.act4Resolution.executiveSummaryZh}
            </p>

            <div className="mt-5 grid gap-4 md:grid-cols-3">
              {item.act4Resolution.stepByStepStrategyZh.map((st, idx) => (
                <div key={idx} className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <div className="text-xs font-bold text-pharma-800">{st.stepTitle}</div>
                  <p className="mt-2 text-xs leading-relaxed text-slate-700">{st.detailZh}</p>
                  <div className="mt-3 rounded-lg bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-800 ring-1 ring-slate-200">
                    {t('关键交付物：', 'Deliverable · ')}{st.deliverable}
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50/70 p-4">
              <div className="text-xs font-bold text-amber-900">{t('审评要点与案例推演', 'Review considerations and case analysis')}</div>
              <p className="mt-1.5 text-xs leading-relaxed text-amber-950">
                {item.act4Resolution.fdaNegotiationDynamicsZh}
              </p>
            </div>
          </div>

          {dossier && <RegulatoryPushbackQAPanel dossier={dossier} />}

          {references === 'error' && (
            <ResourceRecovery message={t('关联资料加载失败，本课内容仍可阅读。', 'Related sources couldn’t load. You can still read this lesson.')}
              retry={refRetries < 2 ? () => setRefRetries(r => r + 1) : undefined} />
          )}
          {references === 'loading' && <p role="status">{t('正在加载关联资料…', 'Loading related sources…')}</p>}
          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <h3 className="text-sm font-bold">{t('本案引文与适用范围', 'Case references and scope')}</h3>
            <p className="mt-2 text-xs">{t('文献用于理解背景。项目对话和决策均为教学材料，不能作为监管原话引用。', 'The sources provide context. The dialogue and decisions are teaching examples. Do not quote them as regulators’ statements.')}</p>
            <GuidanceSources citations={item.citations} />
          </section>
          <div className="space-y-4">
            <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <BookOpen className="h-4 w-4 text-blue-600" />
              {t('关联审评与历史先例', 'Related reviews and precedents')}
            </h3>
            {relatedPrecedents.map((p) => (
              <div key={p.id} className="rounded-2xl border border-blue-200 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-base font-bold text-slate-900">
                      {p.brandName} ({p.drugName})
                    </span>
                    <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
                      {p.applicationNumber} · {p.applicationNumber.includes('Discontinued') ? t(`${p.approvalYear} 年发表`, `Published ${p.approvalYear}`) : p.approvalYear}
                    </span>
                    <ProvenanceBadge tag={p.provenanceTag} />
                  </div>
                  <VerificationBadge status={p.verificationStatus} date={p.lastVerified} />
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  {t('申办方', 'Sponsor')} · {p.sponsor} · {t('方案或核查标准', 'Regimen or review criteria')} · <strong>{p.approvedRegimen}</strong>
                </p>

                <div className="mt-4 grid gap-3 md:grid-cols-3 text-xs leading-relaxed">
                  <div className="rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200/70">
                    <div className="font-bold text-slate-800">{t('申办方主张 (Sponsor Position)', 'Sponsor position')}</div>
                    <p className="mt-1 text-slate-600">{p.sponsorPositionZh}</p>
                  </div>
                  <div className="rounded-xl bg-rose-50/60 p-3 ring-1 ring-rose-200/70">
                    <div className="font-bold text-rose-900">{t('审评关注点', 'Review questions')}</div>
                    <p className="mt-1 text-rose-950/85">{p.fdaChallengeZh}</p>
                  </div>
                  <div className="rounded-xl bg-emerald-50/60 p-3 ring-1 ring-emerald-200/70">
                    <div className="font-bold text-emerald-900">{t('结果与影响', 'Outcome and implications')}</div>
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
            <h3 className="text-sm font-bold text-slate-900">{t('相关指南、机构资料及原始来源', 'Guidance, agency resources and primary sources')}</h3>
            <div className="mt-3 grid gap-3 md:grid-cols-2">
              {relatedGuidances.map((g) => (
                <div key={g.id} className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-pharma-700">{g.code}</span>
                    <span className="rounded bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-600 ring-1 ring-slate-200">
                      <GuidanceStatus status={g.status} /> · {g.effectiveDate}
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
            <React.Suspense fallback={<p role="status">{t('正在载入专题独立作业…', 'Loading assignment…')}</p>}>
              <AssignmentStudio key={item.id} id={item.id} />
            </React.Suspense>
          )}
          {dossier && <StudyDesignBlueprintPanel dossier={dossier} />}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-base font-bold text-slate-900">
              {t('如何与团队讨论本案', 'Discussing the case with your team')}
            </h2>
            <div className="mt-4 space-y-4">
              {item.act5Playbook.talkingPoints.map((tp, idx) => (
                <div key={idx} className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-md bg-pharma-700 px-2.5 py-1 text-xs font-bold text-white">
                      {t('对象：', 'Audience · ')}{tp.group}
                    </span>
                    <span className="text-xs font-semibold text-slate-700">
                      {t('核心目标：', 'Goal · ')}{tp.objectiveZh}
                    </span>
                  </div>
                  <blockquote className="mt-3 rounded-lg border-l-4 border-emerald-500 bg-white p-3.5 text-xs leading-relaxed text-slate-800">
                    "{tp.whatToSayEn}"
                  </blockquote>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2 text-xs">
                    <div className="rounded-lg bg-emerald-50/70 p-2.5 text-emerald-900">
                      <strong>{t('为什么有效：', 'Why it works · ')}</strong>
                      {tp.whyItWorksZh}
                    </div>
                    <div className="rounded-lg bg-rose-50/70 p-2.5 text-rose-900">
                      <strong>{t('避坑警示：', 'Watch for · ')}</strong>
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
              <CopyButton text={item.act5Playbook.workplaceTemplate.contentEn}
                label={t('一键复制英文工作模板', 'Copy template')} success={t('已复制到剪贴板', 'Copied to clipboard')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-sky-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-800" />
            </div>
            <pre className="whitespace-pre-wrap bg-slate-50 p-5 font-mono text-xs leading-relaxed text-slate-800">
              {item.act5Playbook.workplaceTemplate.contentEn}
            </pre>
            <div className="border-t border-slate-200 bg-pharma-50/50 px-5 py-3 text-xs text-slate-700">
              <strong>{t('使用说明：', 'How to use this template · ')}</strong>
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
          {t('上一幕', 'Back')}
        </button>

        {act < 5 ? (
          <button
            onClick={() => onActChange(act + 1)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-pharma-700 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-pharma-600"
          >
            {t('下一步 · ', 'Next · ')}{steps[act].label}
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
            {nextId ? t(`完成并学习 ${nextId}`, `Finish and open ${nextId}`) : t('完成并返回案例库', 'Finish and return to cases')}
          </button>
        )}
      </div>
    </div>
  );
};
