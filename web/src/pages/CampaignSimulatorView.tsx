import { displayPct } from '../engine/campaignExperiments';
import { CampaignGuide } from '../components/CampaignGuide';
import { ScalingMath, ExposureMath, DiagnosticMath, DoseMath } from '../components/CampaignMath';
import { campaignDisplayText } from '../i18n/campaignLabels';
import { useLanguage, useText } from '../i18n';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  BarChart3,
  Check,
  CheckCircle2,
  Clock,
  Dices,
  DollarSign,
  Download,
  Eye,
  FileText,
  FlaskConical,
  Gamepad2,
  Link2,
  Mail,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Upload,
  Users,
} from 'lucide-react';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import {
  campaignArchetypes,
  PHASE3_RULES,
  STAGE3_RULES,
  CAMPAIGN_STARTS,
  evaluateStage3PopPkLab,
  evaluateStage4Crises,
  getStage2ShockInfo,
  getStage4CmcCrisisCopy,
  getStage4ExtraCrisisCopy,
  getStage6ModalityPillarCopy,
  simulateStage5DoseArms,
  type CampaignArchetypeId,
  type CampaignDifficulty,
  type CampaignStartStage,
  type ClinOpsToleranceChoice,
  type CmcCrisisChoice,
  type DoseTierV2,
  type ExtraCrisisChoice,
  type Phase3Plan,
  type PopPkEstimationMethod,
  type PopPkModelSpec,
  type PortfolioAllocationChoice,
  type Stage1Decisions,
  type Stage2BackfillChoice,
  type Stage4Decisions,
  type Stage5Decisions,
  type Stage6Decisions,
  type UspiAuditAction,
} from '@web/engine/campaignEngine';

import {
  CAMPAIGN_ENGINE_VERSION, campaignErrorText, displayCampaignReplay, exportCampaignRun, importCampaignRun, initialCampaignDrafts, lockCampaignStage, reopenCampaignStage, runCampaign,
  type CampaignAction, type CampaignConfig, type CampaignDrafts, type ImportedCampaign, type StageNumber,
} from '@web/engine/campaignRun';
import { buildAbsoluteShareUrl } from '@web/utils/hashRouter';
import type { CampaignRunInput } from '@web/utils/learningProfile';

type ActiveStep =
  | 'SETUP'
  | 'STAGE_1'
  | 'STAGE_2'
  | 'STAGE_3'
  | 'STAGE_4'
  | 'STAGE_5'
  | 'STAGE_6'
  | 'STAGE_7'
  | 'STAGE_8';

function Phase3Result({ plan }: { plan: Phase3Plan }) {
  const t = useText();
  const { phase3PlanStatus, expectedIttPct, recommendedPhase3N, assuranceAtRecommendedNPct } = plan;
  if (phase3PlanStatus === 'REACHED' && recommendedPhase3N != null && assuranceAtRecommendedNPct != null) {
    return (
      <span className="font-bold text-emerald-700">
        {t('达标 · 总 N=', 'Target met · Total N=')}{recommendedPhase3N}{t('（每组', ' (per arm')} {recommendedPhase3N / 2}{t('） · 回代', ') · Verified probability')} {displayPct(assuranceAtRecommendedNPct)}
      </span>
    );
  }
  if (phase3PlanStatus === 'OUT_OF_RANGE') {
    return <span>{t('范围内未达标 · 总 N=', 'Target missed · Total N=')}{PHASE3_RULES.maxTotalN} {t('时为', 'gives')} {displayPct(plan.assuranceAtMaxNPct)}</span>;
  }
  if (phase3PlanStatus === 'UNREACHABLE' && expectedIttPct != null) {
    return (
      <span>
        {t('模型下不可达 ·', 'Unattainable in this model ·')} {expectedIttPct <= PHASE3_RULES.comparatorPct
          ? t('ITT 响应未超过对照', 'ITT response does not exceed control')
          : t(`保留不确定性后的概率极限为 ${displayPct(plan.assuranceLimitPct)}`, `Probability limit with residual uncertainty is ${displayPct(plan.assuranceLimitPct)}`)}
      </span>
    );
  }
  return <span>{t('输入不足或无效，无法计算', 'Insufficient or invalid inputs')}</span>;
}

export interface CampaignSimulatorViewProps {
  initialArchetype?: CampaignArchetypeId;
  initialSeed?: number;
  initialDifficulty?: CampaignDifficulty;
  initialStartStage?: CampaignStartStage;
  initialPortfolioMode?: boolean;
  onConfigChange?: (archetype: CampaignArchetypeId, seed: number, difficulty: CampaignDifficulty,
    startStage: CampaignStartStage, portfolioMode: boolean) => void;
  onCampaignComplete?: (run: CampaignRunInput) => void;
}

// History navigation starts the requested configuration without pushing another entry.
const speciesZh: Record<string, string> = {
  Mouse: '小鼠', Rat: '大鼠', Dog: '犬', 'Cynomolgus Monkey': '食蟹猴',
};

export const CampaignSimulatorView: React.FC<CampaignSimulatorViewProps> = (props) => {
  const { initialArchetype, initialSeed, initialDifficulty, initialStartStage, initialPortfolioMode } = props;
  const external = useMemo<CampaignConfig>(() => ({
    archetype: initialArchetype ?? 'ORAL_KINASE', seed: initialSeed ?? 202604,
    difficulty: initialDifficulty ?? 'STANDARD', startStage: initialStartStage ?? 'STAGE_1_FIH',
    portfolioMode: initialPortfolioMode ?? false,
  }), [initialArchetype, initialSeed, initialDifficulty, initialStartStage, initialPortfolioMode]);
  const [config, setConfig] = useState(external);
  useEffect(() => setConfig(external), [external]);
  // Apply a local click immediately. The matching hashchange keeps the session key,
  // even if the player has already started the run by the time it arrives.
  const changeConfig = (patch: Partial<CampaignConfig>) => {
    const next = { ...config, ...patch };
    setConfig(next);
    props.onConfigChange?.(next.archetype, next.seed, next.difficulty, next.startStage, next.portfolioMode);
  };
  return <CampaignSession key={JSON.stringify(config)} config={config}
    changeConfig={changeConfig} onCampaignComplete={props.onCampaignComplete} />;
};

const CampaignSession: React.FC<{
  config: CampaignConfig;
  changeConfig: (patch: Partial<CampaignConfig>) => void;
  onCampaignComplete?: CampaignSimulatorViewProps['onCampaignComplete'];
}> = ({ config, changeConfig, onCampaignComplete }) => {
  const t = useText();
  const language = useLanguage();
  const confounders: Record<string, string> = {
    FORMULATION_SHIFT: t('剂型或工艺批切换改变有效输入量', 'Formulation or process change shifts the effective dose input'),
    FOOD_EFFECT_FED: t('临床站点改为餐后服药引发强正食物效应', 'Dosing after meals at the site causes a strong positive food effect'),
    METABOLIC_OR_ADA_CL_SHIFT: t('CYP3A4 抑制、UGT1A1 弱代谢者表型或高滴度 ADA 引发清除率偏移', 'CYP3A4 inhibition, a UGT1A1 poor metabolizer phenotype or high ADA titers alter clearance'),
    WEIGHT_OR_RENAL_CL_SHIFT: t('校正体重后仍与肾功能分层（中度肾损或 ICU ARC）相关的清除率差异', 'Clearance differences associated with renal function (moderate impairment or ICU ARC) after weight adjustment'),
    BIOANALYTICAL_ASSAY_DRIFT: t('未交叉验证的区域 CRO 生物分析实验室系统测定偏倚', 'Systematic assay bias at a regional CRO laboratory without cross-validation'),
    NONLINEAR_SAT_OR_TMDD: t('低剂量 TMDD 靶点介导非线性清除/高剂量饱和', 'Nonlinear target-mediated clearance at low doses and saturation at high doses'),
  };
  const { archetype, seed, difficulty, startStage, portfolioMode } = config;
  const start = CAMPAIGN_STARTS[startStage];
  const [step, setStep] = useState<ActiveStep>('SETUP');
  const [copiedWarRoomUrl, setCopiedWarRoomUrl] = useState(false);
  const [manualShareUrl, setManualShareUrl] = useState('');
  const [savedReplay, setImportedReplay] = useState<ImportedCampaign | null>(null);
  const importedReplay = useMemo(() => savedReplay && displayCampaignReplay(savedReplay, language), [savedReplay, language]);
  const [importErrorZh, setImportErrorZh] = useState('');
  const [runId, setRunId] = useState('');
  const lastRecordedKeyRef = useRef('');

  const [actions, setActions] = useState<CampaignAction[]>([]);
  const {
    asset, stage1: s1Out, stage2: s2Out, stage3: s3Out, stage4: s4Out, stage5: s5Out,
    stage6: s6Out, stage7: s7Out, uspiAudit: uspiOut, portfolioOutcome: portfolioOut,
    stage7Irs, uspiClauses, evidenceState, hud, scorecard: finalScorecard,
  } = useMemo(() => runCampaign(config, actions, language), [config, actions, language]);
  const dosimetry = asset.glpToxTable[0]?.kind === 'dosimetry';

  const defaults = () => initialCampaignDrafts(portfolioMode, asset.physics.fmMajorPathway);
  const [draft, setDraft] = useState<CampaignDrafts>(defaults);
  const choices: CampaignDrafts = { ...draft, ...Object.fromEntries(actions.map((a) => [a.stage, a])) };
  const { 1: { decision: s1Dec }, 2: { choice: s2Choice, backfill: s2Backfill }, 3: { decision: s3Spec },
    4: { decision: s4Dec, portfolio: portfolioChoice }, 5: { decision: s5Dec }, 6: { decision: s6Dec },
    7: { responses: s7Resp, uspi: uspiActions } } = choices;

  const update = <N extends StageNumber>(stage: N, values: Partial<CampaignDrafts[N]>) => {
    if (actions.some((a) => a.stage === stage)) return;
    setDraft((prev) => ({ ...prev, [stage]: { ...prev[stage], ...values } }));
  };
  const lock = (stage: StageNumber) => setActions(lockCampaignStage(config, actions, draft[stage]));
  const redo = (action: CampaignAction) => {
    setActions(reopenCampaignStage(actions, action.stage));
    setDraft({ ...defaults(), [action.stage]: action });
    if (finalScorecard) setRunId(newRunId());
    setStep(`STAGE_${action.stage}`);
  };

  // Once locked, receipt, plots, HUD and export all come from the same decisions.
  const s3Locked = Boolean(s3Out);
  const s4Locked = Boolean(s4Out);
  const liveS3 = useMemo(
    () => s3Out ?? evaluateStage3PopPkLab(asset, s3Spec, { stage1: s1Out, stage2: s2Out }, language),
    [s3Out, asset, s3Spec, s1Out, s2Out, language]
  );
  const liveS4 = useMemo(() => s4Out ?? evaluateStage4Crises(asset, s4Dec, language), [s4Out, asset, s4Dec, language]);
  const stage5Arms = useMemo(() => s5Out?.arms ?? simulateStage5DoseArms(asset, evidenceState),
    [s5Out, asset, evidenceState]);

  const stage2Shock = useMemo(() => getStage2ShockInfo(asset, language), [asset, language]);
  const stage4CmcCopy = useMemo(() => getStage4CmcCrisisCopy(asset, language), [asset, language]);
  const stage4ExtraCopy = useMemo(
    () => getStage4ExtraCrisisCopy(asset.physics.stage4ExtraCrisisId, language),
    [asset, language]
  );
  const stage6PillarCopy = useMemo(() => getStage6ModalityPillarCopy(asset, language), [asset, language]);

  useEffect(() => {
    if (step !== 'STAGE_8' || !finalScorecard || !onCampaignComplete || !runId) return;
    if (lastRecordedKeyRef.current === runId) return;
    lastRecordedKeyRef.current = runId;
    const record = {
      runId, archetypeId: archetype, codeName: asset.physics.codeName, difficulty, startStage, portfolioMode,
      overallScore: finalScorecard.overallScore, letterGrade: finalScorecard.letterGrade,
      verdict: finalScorecard.verdict, pmrCount: finalScorecard.pmrCount, seed,
    };
    onCampaignComplete(record);
  }, [step, finalScorecard, runId, onCampaignComplete, archetype, seed, asset, difficulty, startStage, portfolioMode]);

  const resetProgress = () => {
    setActions([]);
    setDraft(defaults());
    setImportedReplay(null);
    setImportErrorZh('');
    setStep('SETUP');
  };

  const handleExportReplay = () => {
    if (!finalScorecard) return;
    const snap = exportCampaignRun(config, actions, undefined, language);
    const blob = new Blob([JSON.stringify(snap, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ClinPharm_PMx_edu_Replay_${asset.physics.codeName}_${seed}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportReplay = async (file: File) => {
    setImportErrorZh('');
    setImportedReplay(null);
    try {
      if (file.size > 256_000) throw new Error('战报超出大小限制。');
      setImportedReplay(importCampaignRun(await file.text()));
    } catch (err) {
      setImportErrorZh(err instanceof Error ? err.message : '战报读取失败。');
    }
  };

  const newRunId = () => globalThis.crypto?.randomUUID?.() ?? `campaign_${Date.now()}`;
  const startCampaign = () => {
    resetProgress();
    setRunId(newRunId());
    setStep(`STAGE_${start.first}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const rollNewSeed = () => {
    const next = Math.floor(100000 + Math.random() * 899999);
    changeConfig({ seed: next === seed ? next + 1 : next });
  };

  const cohortAScatter = useMemo(
    () => liveS3.updatedScatter.filter((p) => p.cohort === 'Cohort A (Base Ph1)'),
    [liveS3]
  );
  const cohortBScatter = useMemo(
    () => liveS3.updatedScatter.filter((p) => p.cohort === 'Cohort B (New Ph1b)'),
    [liveS3]
  );
  const cohortCScatter = useMemo(
    () => liveS3.updatedScatter.filter((p) => p.cohort === 'Cohort C (Global/Special)'),
    [liveS3]
  );

  const STEPS_NAV: Array<{ id: ActiveStep; label: string; done: boolean }> = [
    { id: 'SETUP', label: t('0. 项目设置', '0. Program setup'), done: step !== 'SETUP' },
    { id: 'STAGE_1', label: t('1. 首次人体试验', '1. First-in-human study'), done: !!s1Out },
    { id: 'STAGE_2', label: t('2. SAD/MAD 情景', '2. SAD/MAD scenario'), done: !!s2Out },
    { id: 'STAGE_3', label: t('3. PopPK 协变量', '3. PopPK covariates'), done: !!s3Out },
    { id: 'STAGE_4', label: t('4. 跨部门决策', '4. Team decisions'), done: !!s4Out },
    { id: 'STAGE_5', label: t('5. 模拟 IIb 期与 PTRS', '5. Phase 2b and PTRS'), done: !!s5Out },
    { id: 'STAGE_6', label: t('6. 临床药理评估', '6. Clinical pharmacology'), done: !!s6Out },
    { id: 'STAGE_7', label: t('7. FDA 限时问询', '7. FDA requests'), done: !!s7Out },
    { id: 'STAGE_8', label: t('8. 最终审评与 USPI', '8. Decision & USPI'), done: !!finalScorecard },
  ];

  return (
    <div className="space-y-6 [overflow-wrap:anywhere]">
      <div className="rounded-2xl border border-[#dadce0] bg-[#f0f4f9] p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-[11px] font-medium text-[#1967d2] ring-1 ring-[#dadce0]">
              <Gamepad2 className="h-3.5 w-3.5" />
              {t('研发模拟 · 9 类药物，8 个阶段', 'Campaign War Room · 9 drug archetypes, 8 stages')}
            </div>
            <h1 className="mt-2.5 font-display text-xl font-semibold tracking-tight text-[#1f1f1f] sm:text-2xl">
              {asset.physics.codeName} · {asset.physics.modalityLabel} ({asset.physics.taLabel})
            </h1>
            <p className="mt-1 text-xs text-[#5f6368]">
              {asset.physics.competitorBenchmark} {t('· 随机种子', '· Seed')}{' '}
              <span className="font-mono font-semibold text-[#1967d2]">#{seed}</span> {t('· 难度：', '· Difficulty ')}
              <span className="font-semibold text-[#1f1f1f]">
                {difficulty === 'PRINCIPAL_HARDCORE' ? t('进阶模式', 'Advanced') : t('标准模式', 'Standard')}
              </span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={rollNewSeed}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#1a73e8] px-4 py-2 text-xs font-medium text-white shadow-sm transition hover:bg-[#1557b0]"
            >
              <Dices className="h-3.5 w-3.5" />
              {t('随机新分子', 'Random compound')}
            </button>
            <button
              type="button"
              onClick={async () => {
                const url = buildAbsoluteShareUrl({ tab: 'campaign', ...config });
                try {
                  await navigator.clipboard.writeText(url);
                  setManualShareUrl('');
                  setCopiedWarRoomUrl(true);
                  setTimeout(() => setCopiedWarRoomUrl(false), 1800);
                } catch {
                  setCopiedWarRoomUrl(false);
                  setManualShareUrl(url);
                }
              }}
              className="inline-flex items-center gap-1 rounded-full border border-[#dadce0] bg-white px-3.5 py-2 text-xs font-medium text-[#444746] transition hover:bg-[#f8f9fa]"
            >
              {copiedWarRoomUrl ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#137333]" />
                  {t('已复制开局链接', 'Setup link copied')}
                </>
              ) : (
                <>
                  <Link2 className="h-3.5 w-3.5" />
                  {t('复制开局链接', 'Copy setup link')}
                </>
              )}
            </button>
            {step !== 'SETUP' && (
              <button
                onClick={resetProgress}
                className="inline-flex items-center gap-1 rounded-full border border-[#dadce0] bg-white px-4 py-2 text-xs font-medium text-[#444746] transition hover:bg-[#f8f9fa]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {t('重新建档', 'New setup')}
              </button>
            )}
          </div>
        </div>

        {manualShareUrl && (
          <label className="mt-3 block text-xs">
            {t('浏览器未允许自动复制，请手动复制开局链接。', 'Your browser blocked automatic copying. Copy the setup link manually.')}
            <input readOnly onFocus={(e) => e.target.select()} value={manualShareUrl} className="block w-full rounded border p-2" />
          </label>
        )}
        {step === 'SETUP' ? (
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-[#dadce0] pt-3 text-sm">
            <p>{t('初次体验可沿用当前设置，或在下方更换分子和起始阶段。', 'Start with the current settings or change the compound and starting stage below.')}</p>
            <button className="min-h-10 font-semibold text-[#0b57d0] hover:underline"
              onClick={() => document.getElementById('campaign-start')?.focus()}>
              {t('跳到开局确认 ↓', 'Review setup ↓')}
            </button>
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
            <HudStat icon={Clock} label={t('累计研发耗时', 'Development time')} value={t(`${hud.months} 月`, `${hud.months} mo`)} tone="sky" />
            <HudStat icon={DollarSign} label={t('累计临药/临床经费', 'Clinical spending')} value={`$${hud.budget}M`} tone="amber" />
            <HudStat icon={ShieldCheck} label={t('FDA 监管信任度', 'FDA trust')} value={`${hud.regTrust}/100`} tone={hud.regTrust >= 70 ? 'emerald' : hud.regTrust >= 50 ? 'amber' : 'rose'} />
            <HudStat icon={Users} label={t('跨部门协作信任', 'Team trust')} value={`${hud.opsTrust}/100`} tone={hud.opsTrust >= 70 ? 'emerald' : 'amber'} />
            <HudStat icon={FlaskConical} label={t('PopPK 模型可信度', 'PopPK credibility')} value={`${hud.modelCred}/100`} tone={hud.modelCred >= 70 ? 'emerald' : hud.modelCred >= 50 ? 'amber' : 'rose'} />
          </div>
        )}

        {/* Cross-Stage Compounding Evidence Strip */}
        {step !== 'SETUP' && (
          <div className="mt-3 flex flex-wrap items-center gap-2 rounded-2xl border border-[#dadce0] bg-white px-3.5 py-2.5 text-[11px] text-[#444746]">
            <span className="font-semibold text-[#1967d2]">{t('实时因果证据链：', 'Evidence so far ')}</span>
            <span className="rounded-full bg-[#f0f4f9] px-2.5 py-0.5 font-mono text-[#1f1f1f]">
              {t('模拟可信度等级', 'Credibility tier')} {evidenceState.middCredibilityTier}
            </span>
            <span className="rounded-full bg-[#f0f4f9] px-2.5 py-0.5 font-mono text-[#1f1f1f]">
              {t('暴露偏倚：', 'Exposure bias ')}{evidenceState.signedExposureBiasPct > 0 ? '+' : ''}
              {evidenceState.signedExposureBiasPct}%
            </span>
            <span className="rounded-full bg-[#f0f4f9] px-2.5 py-0.5 font-mono text-[#1f1f1f]">
              {t('综合不确定度 ω：', 'Overall uncertainty ω ')}{evidenceState.effectiveUncertaintyOmegaPct}%
            </span>
            <span className="rounded-full bg-[#f0f4f9] px-2.5 py-0.5 font-mono text-[#1f1f1f]">
              {t('Backfill：', 'Backfill ')}{evidenceState.backfillEvidenceStrength}
            </span>
            {evidenceState.activeDeficiencies.length > 0 && (
              <span className="rounded-full bg-[#fce8e6] px-2.5 py-0.5 font-semibold text-[#c5221f]">
                {t('携带上游隐患：', 'Open issues ')}{evidenceState.activeDeficiencies.length} {t('项', ' total')}
              </span>
            )}
          </div>
        )}

        <p className="mt-3 text-xs leading-relaxed text-slate-600">
          {t('本局从 Stage', 'Starting at Stage')} {start.first} {t('开始。面板含开局前已耗用的', '. Totals include')} {start.months} {t('月和 $', 'mo and $')}{start.budget}{t('M， 效率分仅比较剩余阶段（基准', 'M already spent. Efficiency covers only the remaining stages (benchmark')} {start.remainingMonths} {t('月、$', 'mo and $')}{start.remainingBudget}{t('M）。', 'M).')}
          {start.first > 1 && t('跳过的阶段没有已完成的评审记录，也不计奖励。', ' Skipped stages have no review record and earn no bonus.')}
          {start.first === 5 && t('未提供 Stage 3 模型依据，本局不授予高可信度或模型强辩资格。', ' No Stage 3 evidence is available for high credibility or a strong model-based defense.')}
          {start.first === 5 && portfolioMode && t('组合事件仅在 Stage 4 生效，本局不计组合结果。', ' The portfolio event applies only to Stage 4 and is excluded from this run.')}
        </p>
        {/* 9-Step Progress Strip */}
        {step !== 'SETUP' && <div className="mt-4 flex flex-wrap gap-1.5">
          {STEPS_NAV.map((s) => (
            <div
              key={s.id}
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-medium ${
                step === s.id
                  ? 'bg-[#1a73e8] text-white shadow-sm'
                  : s.done
                  ? 'bg-[#e6f4ea] text-[#137333]'
                  : 'border border-[#dadce0] bg-white text-[#5f6368]'
              }`}
            >
              {s.done && <CheckCircle2 className="h-3 w-3" />}
              {s.label}
            </div>
          ))}
        </div>}
        {actions.length > 0 && (
          <details className="mt-3 text-xs text-slate-700">
            <summary className="cursor-pointer font-semibold">{t('重做已锁定的阶段', 'Reopen a locked stage')}</summary>
            <p className="my-2">{t('选择后会解除该阶段的锁定，清除后续选择和得分。已完成的战绩会保留。', 'Reopening a stage clears later choices and scores. Completed run records are retained.')}</p>
            <div className="flex flex-wrap gap-2">
              {actions.map((action) => (
                <button key={action.stage} type="button" onClick={() => redo(action)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 hover:bg-slate-50">
                  {t('重做 Stage', 'Reopen Stage')} {action.stage}
                </button>
              ))}
            </div>
          </details>
        )}
      </div>

      {step !== 'SETUP' && <CampaignGuide key={step} config={config} asset={asset} choices={choices} actions={actions}
        step={step === 'STAGE_8' ? 8 : Number(step.slice(-1)) as StageNumber}
        apply={a => update(a.stage, a)} />}

      {/* =================================================================== */}
      {/* STEP 0: 9-ARCHETYPE PORTFOLIO SETUP                                 */}
      {/* =================================================================== */}
      {step === 'SETUP' && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {t('选择药物类型和难度', 'Choose an archetype and difficulty')}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  {t('数据由原型参数与随机种子生成。剂量选项、模型指标、监管反馈、预算和评分均服务于教学推演，不用于实际用药或研究设计。', 'Archetype parameters and a random seed generate the data. Doses, metrics, regulatory responses, budgets and scores are educational. Do not use them for dosing or study design.')}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => changeConfig({ portfolioMode: !portfolioMode })}
                  className={`rounded-lg border px-3 py-1 text-xs font-semibold transition ${
                    portfolioMode
                      ? 'border-amber-500 bg-amber-100 text-amber-950'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {portfolioMode ? t('双项目模式已开启', 'Portfolio mode on') : t('开启双项目模式', 'Enable portfolio mode')}
                </button>
                <div className="flex items-center gap-1 rounded-full bg-[#f0f4f9] p-1">
                  {(['STANDARD', 'PRINCIPAL_HARDCORE'] as CampaignDifficulty[]).map((d) => (
                    <button
                      key={d}
                      onClick={() => changeConfig({ difficulty: d })}
                      className={`rounded-full px-3.5 py-1 text-xs font-medium transition ${
                        difficulty === d ? 'bg-[#1a73e8] text-white shadow-sm' : 'text-[#444746] hover:text-[#1f1f1f]'
                      }`}
                    >
                      {d === 'STANDARD' ? t('标准', 'Standard') : t('进阶', 'Advanced')}
                    </button>
                  ))}
                </div>
                <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                  <Upload className="h-3.5 w-3.5 text-pharma-700" />
                  {t('导入模拟报告（JSON）', 'Import a report (JSON)')}
                  <input
                    type="file"
                    accept="application/json"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleImportReplay(f);
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
            </div>

            {importErrorZh && (
              <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
                {campaignErrorText(importErrorZh, language)}
              </div>
            )}

            {importedReplay && (
              <div className="mt-3 rounded-xl border border-emerald-300 bg-emerald-50/70 p-4 text-xs text-emerald-950 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <strong>
                    {t('已载入模拟记录 · ', 'Loaded report · ')}{importedReplay.codeName} (#{importedReplay.seed}{t(') · 评级', ') · Grade')} {importedReplay.letterGrade} ({importedReplay.overallScore}/100) · {importedReplay.schemaVersion === 'WAR_ROOM_V4' && language === 'en' ? importedReplay.verdict.replaceAll('_', ' ') : importedReplay.verdictTitleZh}
                  </strong>
                  <button
                    type="button"
                    onClick={() => setImportedReplay(null)}
                    className="rounded bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700 ring-1 ring-slate-200"
                  >
                    {t('关闭回放', 'Close replay')}
                  </button>
                </div>
                <div className="font-mono text-[11px]">
                  {t('假设获批后的模拟峰值销售 $', 'Simulated peak sales if approved — $')}{importedReplay.peakSalesEstimateB}{t('B/yr · 总耗时', 'B/yr · Time')} {importedReplay.totalMonths} {t('月 · 经费 $', 'mo · Cost $')}{importedReplay.totalBudgetM}M · PMR {importedReplay.pmrCount} {t('项', ' total')}
                </div>
                {importedReplay.schemaVersion === 'WAR_ROOM_V4' ? (
                  <p>{t('V4 历史快照仅供查看，缺少有序动作，无法重演。导入不会新增战绩。', 'V4 reports are read-only snapshots without ordered actions. Importing adds no new result.')}</p>
                ) : (
                  <div className="space-y-1">
                    <p>{t('引擎', 'Engine')} {importedReplay.engineVersion} {t('已按顺序重演', 'verified')} {importedReplay.actions.length} {t('个阶段，结果一致。导入不会新增战绩。', 'stages in order. Results match. Importing adds no new result.')}</p>
                    {importedReplay.engineVersion !== CAMPAIGN_ENGINE_VERSION && <p>
                      {t('原成绩按历史版本核验。新版按采样时间重新计算浓度，并将体重和肾功能分开评估。同一种子重新开局的结果可能不同。', 'Scores use the original rules. The new model recalculates concentrations at each sample time and evaluates weight and renal function separately. A new run with the same seed may give different results.')}
                    </p>}
                    <p>{importedReplay.difficulty} · {importedReplay.startStage} · {importedReplay.portfolioMode ? t('组合模式', 'Portfolio mode') : t('单管线', 'Single program')}</p>
                    <ReplaySteps key={importedReplay.exportedAt} replay={importedReplay} />
                  </div>
                )}
                <details>
                  <summary className="cursor-pointer">{importedReplay.schemaVersion === 'WAR_ROOM_V4'
                    ? t('查看原始战报记录', 'View original report text in its saved language')
                    : t('查看事件轨迹', 'View event history')}</summary>
                  {importedReplay.causalChainTrace.map((event, i) => (
                    <p key={i}>{campaignDisplayText(event.stage)} · {campaignDisplayText(event.eventZh)} · {campaignDisplayText(event.downstreamImpactZh)}</p>
                  ))}
                  {importedReplay.schemaVersion === 'WAR_ROOM_V4' && importedReplay.uspiAuditSummaryZh}
                </details>
                {importedReplay.schemaVersion !== 'WAR_ROOM_V4' && importedReplay.uspiAuditSummaryZh && (
                  <div className="text-[11px]">{importedReplay.uspiAuditSummaryZh}</div>
                )}
                <pre className="max-h-40 overflow-y-auto whitespace-pre-wrap rounded-lg bg-slate-950 p-2.5 font-mono text-[11px] text-slate-200">
                  {importedReplay.uspiLabelSnippetEn}
                </pre>
              </div>
            )}

            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {campaignArchetypes(language).map((item) => {
                const selected = archetype === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => changeConfig({ archetype: item.id })}
                    className={`rounded-xl border p-3.5 text-left transition ${
                      selected
                        ? 'border-pharma-600 bg-pharma-50/75 ring-2 ring-pharma-500/20'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="rounded bg-slate-900 px-1.5 py-0.5 text-[10px] font-bold text-white">
                        {item.modality}
                      </span>
                      <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                        {item.ta}
                      </span>
                    </div>
                    <div className="mt-2 text-xs font-bold text-slate-900">{item.titleZh}</div>
                    <div className="text-[10px] font-semibold text-pharma-700">{item.competitor}</div>
                    <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-slate-600">
                      {item.summaryZh}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-7">
              <h2 className="text-sm font-bold text-slate-900">{t('选择起始阶段', 'Choose a starting stage')}</h2>
              <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
                {[
                  {
                    id: 'STAGE_1_FIH' as CampaignStartStage,
                    title: t('完成全部 8 个阶段', 'Full eight-stage campaign'),
                    desc: t('从首次人体试验设计开始，分析单次和多次给药数据，完成 3 个队列的 PopPK 分析、跨部门决策、IIb 期剂量选择、临床药理评估、审评答复和最终审评。', 'Start with first-in-human design. Review single and multiple doses, analyze population PK in 3 cohorts, make team decisions, select a phase 2b dose, assess clinical pharmacology and respond to reviewers before the final decision.'),
                  },
                  {
                    id: 'STAGE_3_POPPK_LAB' as CampaignStartStage,
                    title: t('阶段 3 · PopPK 分析', 'Stage 3 · Population PK'),
                    desc: t('分析 180 条观测数据，识别两个隐藏的协变量效应并检查模拟残差，再处理制剂、临床运营与申报问题。', 'Examine 180 observations, identify two hidden covariate effects and check simulated residuals. Continue to formulation, trial operations and submission decisions.'),
                  },
                  {
                    id: 'STAGE_5_OPTIMUS_FILING' as CampaignStartStage,
                    title: t('阶段 5 · 剂量选择与申报', 'Stage 5 · Dose selection and filing'),
                    desc: t('比较 4 个剂量方案的 PTRS 评分，完成 6 项临床药理评估，答复限时 48 小时的 FDA 问询并审核美国处方信息（USPI）。', 'Compare PTRS scores for 4 dosing strategies, review 6 clinical pharmacology topics, respond to 48-hour FDA requests and check the US prescribing information (USPI).'),
                  },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    onClick={() => changeConfig({ startStage: opt.id })}
                    className={`rounded-xl border p-3.5 text-left transition ${
                      startStage === opt.id
                        ? 'border-pharma-600 bg-pharma-50/75 ring-2 ring-pharma-500/20'
                        : 'border-slate-200 bg-slate-50/50 hover:bg-white'
                    }`}
                  >
                    <div className="text-xs font-bold text-slate-900">{opt.title}</div>
                    <p className="mt-1 text-[11px] leading-relaxed text-slate-600">{opt.desc}</p>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col justify-between rounded-2xl border border-pharma-200 bg-pharma-50/50 p-5 shadow-sm lg:col-span-5">
              <div className="space-y-1.5 text-xs text-slate-700">
                <div className="text-[11px] font-bold uppercase tracking-wider text-pharma-700">
                  {t('开局确认 · Stage', 'Review setup · Stage')} {start.first} · {difficulty === 'STANDARD' ? t('标准', 'Standard') : t('进阶', 'Advanced')}
                </div>
                <div>
                  <strong>{t('候选代号：', 'Candidate ')}</strong>
                  <span className="font-mono font-bold text-slate-900">{asset.physics.codeName}</span> ({asset.physics.modalityLabel})
                </div>
                <div>
                  <strong>{t('异速缩放预测的人体清除率：', 'Predicted human CL ')}</strong>
                  {asset.allometricPrediction.predictedHumanCl_Lhr} {t('L/h (指数 b=', 'L/h (exponent b=')}{asset.allometricPrediction.exponent}, R²={asset.allometricPrediction.rSquared})
                </div>
                <div>
                  <strong>{t('制剂/给药：', 'Formulation/route ')}</strong>
                  {asset.cmcProfile.bcsOrModalityClass}
                </div>
                <div className="text-amber-800 font-semibold">
                  {t('种子 #', 'Seed #')}{seed} {t('决定两个队列的隐藏因素与部门事件。', 'sets the hidden factors for two cohorts and the team events.')}
                </div>
              </div>
              <button
                id="campaign-start"
                onClick={startCampaign}
                className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-pharma-700 px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-pharma-800"
              >
                <Play className="h-4 w-4" />
                {start.first === 1 ? t('启动 8 阶段模拟', 'Start all eight stages') : t(`从阶段 ${start.first} 开始模拟`, `Start at Stage ${start.first}`)}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* STAGE 1: PRE-IND / FIH TRANSLATION                                  */}
      {/* =================================================================== */}
      {step === 'STAGE_1' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-slate-900">
                  {t('1A. 模拟多物种 PK 与基于表中数据的对数线性回归', '1A. Simulated multispecies PK and log-linear regression on the table values')}
                </h2>
                <span className="rounded-full bg-sky-50 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-sky-700">
                  {t('预测 CL', 'Predicted CL')} = {asset.allometricPrediction.predictedHumanCl_Lhr} L/h (R²={asset.allometricPrediction.rSquared})
                </span>
              </div>
              <div className="mt-3 overflow-x-auto" role="region" tabIndex={0}
                aria-label={t('多物种药代动力学数据，可横向滚动', 'Multispecies PK data, scroll horizontally')}>
                <table className="w-full min-w-[30rem] text-left text-xs [overflow-wrap:normal]">
                  <thead className="border-b border-slate-200 bg-slate-50 text-[11px] text-slate-500">
                    <tr>
                      <th className="px-2 py-1.5">{t('物种', 'Species')}</th>
                      <th className="px-2 py-1.5">BW (kg)</th>
                      <th className="px-2 py-1.5">CL (L/h)</th>
                      <th className="px-2 py-1.5">Vss (L)</th>
                      <th className="px-2 py-1.5">t1/2 (h)</th>
                      <th className="px-2 py-1.5">F%</th>
                      <th className="px-2 py-1.5">fu</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono">
                    {asset.preclinicalPk.map((r) => (
                      <tr key={r.species}>
                        <td className="px-2 py-1.5 font-sans font-semibold text-slate-800">{t(speciesZh[r.species] ?? r.species, r.species)}</td>
                        <td className="px-2 py-1.5">{r.bw_kg}</td>
                        <td className="px-2 py-1.5">{r.cl_Lhr}</td>
                        <td className="px-2 py-1.5">{r.vss_L}</td>
                        <td className="px-2 py-1.5">{r.tHalf_hr}</td>
                        <td className="px-2 py-1.5">{r.bioavailabilityPct}%</td>
                        <td className="px-2 py-1.5">{r.fuPlasma}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="mt-3 h-40 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ScatterChart margin={{ top: 6, right: 16, bottom: 6, left: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis type="number" dataKey="logBw" name="log10(BW)" fontSize={10} />
                    <YAxis type="number" dataKey="logCl" name="log10(CL)" fontSize={10} />
                    <Tooltip cursor={{ strokeDasharray: '3 3' }} />
                    <Scatter isAnimationActive={false} name={t('物种 CL vs BW', 'CL vs body weight by species')} data={asset.allometricPrediction.plotPoints} fill="#0284c7" />
                  </ScatterChart>
                </ResponsiveContainer>
              </div>
              <ScalingMath asset={asset} />
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-sm font-bold text-slate-900">
                {dosimetry
                  ? t('1B. Ac-225 单次给药活度与器官加权吸收剂量 Gy(RBE)', '1B. Single-dose Ac-225 activity and RBE-weighted organ doses in Gy(RBE)')
                  : t('1B. 单次给药毒代动力学（TK）· 总 AUC₀–∞ 与游离 AUC₀–∞（µg·h/mL）。倍数 s 与毒性分级为预设值。', '1B. Single-dose toxicokinetics · Total and unbound AUC₀–∞ (µg·h/mL). Multipliers s and toxicity grades are preset.')}
              </h2>
              {dosimetry && <p className="mt-1 text-xs text-slate-600">
                {t('本表采用虚拟大鼠剂量学系数及预设毒性分级。每个器官的吸收剂量（Gy）乘以假定的 RBE 5 得到加权值。不能据此推断人体耐受剂量。', 'The exercise uses simulated rat dosimetry coefficients and preset toxicity grades. Multiply each organ’s absorbed dose in Gy by an assumed RBE of 5. These values cannot establish human tolerance.')}
              </p>}
              <div className="mt-3 overflow-x-auto" role="region" tabIndex={0}
                aria-label={dosimetry ? t('模拟器官剂量学数据，可横向滚动', 'Simulated organ dosimetry, scroll horizontally') : t('模拟毒代动力学数据，可横向滚动', 'Simulated toxicokinetics, scroll horizontally')}>
                <table className="w-full min-w-[36rem] text-left text-xs [overflow-wrap:normal]">
                  <thead className="border-b border-slate-200 bg-slate-50 text-[11px] text-slate-500">
                    <tr>
                      <th className="px-2 py-1.5">{t('物种', 'Species')}</th>
                      <th className="px-2 py-1.5">{dosimetry ? 'kBq/kg' : 'mg/kg'}</th>
                      <th className="px-2 py-1.5">{dosimetry ? t('肾脏', 'Kidneys') : 's'}</th>
                      <th className="px-2 py-1.5">{dosimetry ? t('红骨髓', 'Red marrow') : 'AUC₀–∞'}</th>
                      <th className="px-2 py-1.5">{dosimetry ? t('唾液腺', 'Salivary glands') : t('游离 AUC₀–∞', 'Unbound AUC₀–∞')}</th>
                      <th className="px-2 py-1.5">{t('分级', 'Grade')}</th>
                      <th className="px-2 py-1.5">{t('关键发现', 'Key findings')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {asset.glpToxTable.map((row, idx) => (
                      <tr key={idx}>
                        <td className="px-2 py-1.5 font-semibold text-slate-800">{t(speciesZh[row.species] ?? row.species, row.species)}</td>
                        {(row.kind === 'dosimetry'
                          ? [row.activity_kBqKg, row.kidney_GyRbe, row.redMarrow_GyRbe, row.salivary_GyRbe]
                          : [row.dose_mgKg, row.exposureMultiplier, row.aucInfinity_ugHrMl, row.unboundAuc_ugHrMl]
                        ).map((value, i) => <td key={i} className="px-2 py-1.5 font-mono">{value}</td>)}
                        <td className="px-2 py-1.5">
                          <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${row.classification === 'NOAEL' ? 'bg-emerald-50 text-emerald-700' : row.classification === 'TOXIC' ? 'bg-rose-50 text-rose-700' : 'bg-amber-50 text-amber-700'}`}>
                            {row.classification}
                          </span>
                        </td>
                        <td className="px-2 py-1.5 text-[11px] text-slate-600">{row.findingZh}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5 space-y-4">
            <h2 className="text-sm font-bold text-slate-900">{t('1C. IND 申请与首次人体试验决策', '1C. IND and first-in-human decisions')}</h2>
            <p className="text-xs leading-relaxed text-slate-600">
              {t('候选数值来自本局隐藏目标值、固定倍率和下限。动物数据仅提供情景背景，未用于反推这些候选值。', 'These options use hidden targets, fixed multiples and lower limits. The animal data provide context only. They do not determine the dose options.')}
            </p>
            <DecisionGroup
              disabled={!!s1Out}
              title={t('首次人体试验起始方案（预设）', 'Candidate FIH starting doses (preset)')}
              shuffleKey={seed + 101}
              value={s1Dec.startingDoseStrategy}
              onChange={(v) => update(1, { decision: { ...s1Dec, startingDoseStrategy: v as Stage1Decisions['startingDoseStrategy'] } })}
              options={[
                { id: 'MABEL_CONSERVATIVE', label: t(`MABEL 取向 (${asset.physics.mabel_mg} ${asset.physics.doseUnit})`, `MABEL approach (${asset.physics.mabel_mg} ${asset.physics.doseUnit})`), desc: t('模拟 MABEL 取向的选项，未进行体外推算。', 'Simulates MABEL-based selection without an in vitro calculation.') },
                { id: 'ALLOMETRIC_BALANCED', label: t(`多物种异速缩放 + NOAEL 暴露锚定 (${asset.physics.noaelMrsd_mg} ${asset.physics.doseUnit})`, `Multispecies allometry and NOAEL exposure (${asset.physics.noaelMrsd_mg} ${asset.physics.doseUnit})`), desc: t('模拟 NOAEL 取向的选项，未从表中计算安全系数。', 'Simulates a NOAEL-based choice without deriving a safety factor from the table.') },
                { id: 'AGGRESSIVE_HNSTD', label: t(`肿瘤药 HNSTD / STD10 取向（${asset.physics.hnstdOrStd10_mg} ${asset.physics.doseUnit}）`, `Oncology HNSTD/STD10 approach (${asset.physics.hnstdOrStd10_mg} ${asset.physics.doseUnit})`), desc: t('仅供讨论 ICH S9 适用的晚期癌症情景。不能外推至常规非肿瘤试验。', 'Consider this only for advanced cancer within the scope of ICH S9. Do not extrapolate to routine non-oncology trials.') },
              ]}
            />
            <DecisionGroup
              disabled={!!s1Out}
              title={t('剂量递增设计', 'Dose escalation design')}
              shuffleKey={seed + 102}
              value={s1Dec.escalationDesign}
              onChange={(v) => update(1, { decision: { ...s1Dec, escalationDesign: v as Stage1Decisions['escalationDesign'] } })}
              options={[
                { id: 'ATD_TO_BOIN', label: t('加速滴定（ATD）→ BOIN 贝叶斯递增', 'Accelerated titration (ATD) → BOIN'), desc: t('先用单例队列递增剂量，出现 2 级毒性后改用贝叶斯最优区间（BOIN）设计。', 'Start with single-patient cohorts and switch to Bayesian optimal interval (BOIN) escalation after grade 2 toxicity.') },
                { id: 'STEP_UP_PRIMING', label: t('首周期阶梯给药', 'Cycle 1 step-up dosing'), desc: t('首周期先给予 1–2 次较低剂量，再增加到目标维持剂量。', 'Give one or two low priming doses in Cycle 1 before reaching the target maintenance dose.') },
                { id: 'TRADITIONAL_3_PLUS_3', label: t('经典 3+3 规则递增', 'Conventional 3+3 escalation'), desc: t('按预设规则递增剂量，研究中心无需实时更新统计模型。', 'Familiar rule-based design requiring no real-time model updates.') },
              ]}
            />
            <DecisionGroup
              disabled={!!s1Out}
              title={t('I 期 PK 采样设计', 'Phase I PK sampling')}
              shuffleKey={seed + 103}
              value={s1Dec.samplingStrategy}
              onChange={(v) => update(1, { decision: { ...s1Dec, samplingStrategy: v as Stage1Decisions['samplingStrategy'] } })}
              options={[
                { id: 'D_OPTIMAL_BALANCED', label: t('D-Optimal 混合采样（密集子队列 + 稀疏扩展）', 'D-optimal hybrid design with a dense subset and sparse expansion'), desc: t('在首次给药和稳态时选取 6 个采样时间点，兼顾参数估计和研究中心的工作量。', 'Collect six informative samples at first dose and steady state to balance identifiability and site workload.') },
                { id: 'STRICT_INTENSIVE', label: t('全员 12 点严格密集采样', 'Dense 12-point sampling for every participant'), desc: t('完整刻画每位受试者吸收与消除相，便于非房室分析（NCA）直接出值。', 'Characterize individual absorption and elimination profiles for direct noncompartmental analysis (NCA).') },
                { id: 'SPARSE_MINIMAL', label: t('稀疏采样，设 3 个时间点（谷值、峰值和随机时间点）', 'Sparse three-point sampling (trough, peak and random)'), desc: t('最大限度减轻患者采血负担与 CRO 生物分析费用，加快入组速度。', 'Reduce blood draws and bioanalysis costs and speed up enrollment.') },
              ]}
            />
            <button
              disabled={!!s1Out}
              onClick={() => lock(1)}
              className="w-full rounded-xl bg-pharma-700 py-2.5 text-xs font-bold text-white hover:bg-pharma-800"
            >
              {t('模拟 IND 审评和 I 期队列', 'Simulate IND review and Phase I cohorts')}
            </button>
            {s1Out && (
              <div className={`rounded-xl border p-3.5 text-xs ${s1Out.verdictTone === 'rose' ? 'border-rose-300 bg-rose-50 text-rose-900' : s1Out.verdictTone === 'emerald' ? 'border-emerald-300 bg-emerald-50 text-emerald-900' : 'border-amber-300 bg-amber-50 text-amber-900'}`}>
                <p className="leading-relaxed">{s1Out.summaryZh}</p>
                <button
                  onClick={() => setStep('STAGE_2')}
                  className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 py-2 text-xs font-bold text-white hover:bg-slate-800"
                >
                  {t('进入 Stage 2：SAD/MAD 非线性诊断 & 早研突发事件', 'Stage 2 · SAD/MAD nonlinearity and unexpected events')} <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* STAGE 2: SAD/MAD POWER-MODEL NONLINEARITY & EARLY SHOCK EVENT       */}
      {/* =================================================================== */}
      {step === 'STAGE_2' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-6 space-y-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                {t('2A. SAD / MAD 幂模型生成示例（AUC = α·Dose^β）', '2A. SAD/MAD power model example (AUC = α·Dose^β)')}
              </h2>
              <p className="mt-1 rounded-lg bg-sky-50 p-2.5 text-xs text-sky-900">
                {asset.sadMadData.interpretationZh}
              </p>
            </div>
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={asset.sadMadData.points} margin={{ top: 10, right: 16, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="doseLabel" fontSize={10} interval={0}
                    tickFormatter={(_, i) => `${asset.sadMadData.points[i].aucLinearExpected / 100}×`} />
                  <YAxis width={38} fontSize={10} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar isAnimationActive={false} dataKey="aucObserved" name={t('模拟 AUC（相对标尺）', 'Simulated AUC (relative)')} fill="#0284c7" maxBarSize={28} radius={[4, 4, 0, 0]} />
                  <Line isAnimationActive={false} type="linear" dataKey="aucLinearExpected" name={t('理想线性预期 AUC', 'Expected linear AUC')} stroke="#94a3b8" strokeDasharray="4 4" strokeWidth={2} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
            <p className="text-xs text-slate-600">{t('横轴为剂量倍数', 'Dose multiples on the x-axis')} · 1× = {asset.sadMadData.points[2].doseLabel}</p>
            <ExposureMath asset={asset} />
          </div>

          <div className="rounded-2xl border border-amber-200 bg-white p-5 shadow-sm lg:col-span-6 space-y-4">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold text-rose-700 ring-1 ring-rose-200">
              <AlertTriangle className="h-3.5 w-3.5" />
              {t('早研突发部门事件 · 来自', 'Early development event · ')} {stage2Shock.department}
            </div>
            <h2 className="text-sm font-bold text-slate-900">{campaignDisplayText(stage2Shock.titleZh)}</h2>
            <p className="rounded-xl bg-amber-50/80 p-3 text-xs leading-relaxed text-amber-950">
              {stage2Shock.alertZh}
            </p>
            <DecisionGroup
              title={t('1. 早研突发部门事件处置（选项顺序已随机打乱）', '1. Respond to the event (choices shuffled)')}
              shuffleKey={seed + 201}
              value={s2Choice}
              onChange={(v) => update(2, { choice: v as CampaignDrafts[2]['choice'] })}
              options={stage2Shock.options}
            />
            <DecisionGroup
              title={t('2. I 期回填队列与转化药效生物标志物（FDA Project Optimus）', '2. Phase 1 backfill and translational PD biomarkers (FDA Project Optimus)')}
              shuffleKey={seed + 202}
              value={s2Backfill}
              onChange={(v) => update(2, { backfill: v as Stage2BackfillChoice })}
              options={[
                {
                  id: 'BACKFILL_LOWER_DOSES_PD',
                  label: t('在已通过安全性评估的低、中剂量组补充入组 10–12 人，采集配对活检样本以评估靶点占有率或其他药效指标', 'Backfill the cleared low and middle doses with 10–12 participants. Collect paired biopsies for target occupancy or other PD markers.'),
                  desc: t('在剂量递增期间补充低暴露下的客观缓解率（ORR）和药效数据，增加 1.5 个月和 140 万美元。', 'Add low-exposure ORR and PD data during escalation at a cost of 1.5 months and $1.4M.'),
                },
                {
                  id: 'NO_BACKFILL_FAST_MTD',
                  label: t('暂不回填低剂量队列，优先确定最大耐受剂量（MTD）并进入扩展期', 'Defer low-dose backfill and prioritize MTD escalation and expansion'),
                  desc: t('减少低剂量队列对递增阶段入组的影响，将名额留给 II 期单臂扩展队列。', 'Avoid competing enrollment at lower doses and reserve participants for a single-arm Phase II expansion.'),
                },
                {
                  id: 'OVER_SIZED_EXPANSION',
                  label: t('在 3 个剂量组中各增加 30 人，由研究者决定分组，不进行随机分配', 'Add 30 participants at each of 3 doses, with assignment by investigator preference'),
                  desc: t('非随机入组 90 人，预计耗时 5 个月，花费 450 万美元。', 'Enroll 90 participants without randomization in about 5 months at a cost of $4.5M.'),
                },
              ]}
            />
            <button
              onClick={() => {
                lock(2);
                setStep('STAGE_3');
              }}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-pharma-700 py-3 text-xs font-bold text-white hover:bg-pharma-800"
            >
              {t('提交两项决策，进入阶段 3 的三队列 PopPK 分析', 'Submit both decisions and start the stage 3 PopPK analysis of three cohorts')} <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* STAGE 3: INTERACTIVE MULTI-COVARIATE POPPK WORKBENCH + VPC          */}
      {/* =================================================================== */}
      {step === 'STAGE_3' && (
        <div className="space-y-5">
          {s2Out && (
            <div className="rounded-xl border border-pharma-200 bg-pharma-50/70 p-3.5 text-xs text-pharma-950">
              <strong>{t('Stage 2 回执：', 'Stage 2 results')}</strong> {campaignDisplayText(s2Out.summaryZh)}
            </div>
          )}

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-700">
                  <FlaskConical className="h-4 w-4" />
                  {t('Stage 3 · PopPK 规则模拟（', 'Stage 3 · PopPK simulation (')}{liveS3.observationCount} {t('条虚拟观测）', 'simulated observations)')}
                </div>
                <p className="mt-0.5 text-xs text-slate-600">
                  {t('对照元数据，识别 B、C 的预设因素。ΔOFV 代理值须 ≤', 'Use the metadata to identify the factors in cohorts B and C. The required ΔOFV proxy is ≤')} {STAGE3_RULES.deltaOfv} {t('才满足本关数值条件。此处未运行 NONMEM，不能据此推断统计显著性。', '. This exercise does not run NONMEM or establish statistical significance.')}
                </p>
              </div>
              <div className="flex flex-wrap gap-2 font-mono text-xs">
                <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-bold">
                  {t('ΔOFV 代理值', 'ΔOFV proxy')} <span className={liveS3.ofvRuleMet ? 'text-emerald-700' : 'text-rose-700'}>{liveS3.deltaOfv}{t('（', ' (')}{liveS3.ofvRuleMet ? t('达到', 'meets') : t('未达', 'misses')}{t('阈值）', ' threshold)')}</span>
                </span>
                <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-bold">
                  {t('模拟 ω_CL', 'Simulated ω_CL')} <span className="text-indigo-700">{liveS3.omegaClPct}%</span>
                </span>
                <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-bold">
                  {t('B/C 标准化对数残差均值', 'Mean standardized log residuals in B/C')}{' '}
                  <span className={Math.abs(liveS3.cohortBMeanCwres) < 0.45 && Math.abs(liveS3.cohortCMeanCwres) < 0.45 ? 'text-emerald-700' : 'text-rose-700'}>
                    {liveS3.cohortBMeanCwres} / {liveS3.cohortCMeanCwres}
                  </span>
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              {/* Left: Forensic Clues Table + 6 Covariate Toggles */}
              <div className="space-y-4 lg:col-span-5">
                <div className="overflow-x-auto rounded-xl border border-slate-200" role="region" tabIndex={0}
                  aria-label={t('队列对比，可横向滚动', 'Cohort comparison, scroll horizontally')}>
                  <table className="w-full min-w-[26rem] text-left text-[11px] [overflow-wrap:normal]">
                    <thead className="bg-slate-100 text-slate-600">
                      <tr>
                        <th className="px-2 py-1.5">{t('法医比对维度', 'Compare by')}</th>
                        <th className="px-2 py-1.5">{t('队列 A', 'Cohort A')}</th>
                        <th className="px-2 py-1.5">{t('队列 B', 'Cohort B')}</th>
                        <th className="px-2 py-1.5">{t('队列 C', 'Cohort C')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {asset.cohortClues.map((clue) => (
                        <tr key={clue.metric}>
                          <td className="px-2 py-1.5 font-semibold text-slate-800">{clue.metric}</td>
                          <td className="px-2 py-1.5 text-slate-600">{clue.cohortA}</td>
                          <td className="px-2 py-1.5 text-slate-700">{clue.cohortB}</td>
                          <td className="px-2 py-1.5 text-slate-700">{clue.cohortC}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                  <div className="text-xs font-bold text-slate-800">
                    {s3Locked ? t('已锁定 PopPK 模型结构', 'Locked PopPK structure') : t('勾选纳入 PopPK 模型的协变量', 'Select PopPK covariates')}
                  </div>
                  {(
                    [
                      { key: 'includeWtAllometry', label: t('体重异速缩放（CL ∝ WT^0.75，V ∝ WT）', 'Weight scaling (CL ∝ WT^0.75, V ∝ WT)') },
                      { key: 'includeFormulationF1', label: t('剂型或工艺批对有效输入量的影响', 'Effect of formulation or batch on dose input') },
                      { key: 'includeFoodF1', label: t('进餐对生物利用度的影响（FOOD on F1）', 'Food effect on bioavailability (FOOD on F1)') },
                      { key: 'includeMetabolicOrAdaCl', label: t('代谢抑制、UGT1A1 基因型、高滴度 ADA 或 TMDD 对 CL 的影响', 'Effect of metabolic inhibition, UGT1A1 genotype, high ADA titers or TMDD on CL') },
                      { key: 'includeRenalOrWeightCl', label: t('按肾功能（eGFR 或 ARC）分层的 CL 差异', 'CL differences by renal function (eGFR or ARC)') },
                      { key: 'includeCroAssayOffset', label: t('区域 CRO 生物分析跨实验室校准偏倚修正', 'Cross-lab calibration for regional CRO assay bias') },
                    ] as Array<{ key: Exclude<keyof PopPkModelSpec, 'estimationMethod'>; label: string }>
                  ).map((item) => (
                    <label
                      key={item.key}
                      className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-xs font-medium transition ${s3Locked ? '' : 'cursor-pointer'} ${
                        s3Spec[item.key]
                          ? 'border-pharma-600 bg-pharma-50 text-pharma-950'
                          : 'border-slate-200 bg-white text-slate-700'
                      }`}
                    >
                      <input
                        type="checkbox"
                        disabled={s3Locked}
                        checked={Boolean(s3Spec[item.key])}
                        onChange={(e) =>
                          update(3, { decision: { ...s3Spec, [item.key]: e.target.checked } })
                        }
                        className="h-4 w-4 rounded accent-pharma-600"
                      />
                      {item.label}
                    </label>
                  ))}

                  <div className="mt-2 border-t border-slate-200 pt-2.5">
                    <div className="flex items-center justify-between text-[11px] font-bold text-slate-800">
                      <span>{t('BLQ 教学情景', 'BLQ scenario')}</span>
                      <span className={`font-mono ${liveS3.m3Required ? 'text-amber-700' : 'text-slate-500'}`}>
                        {t('全时段 BLQ', 'Overall BLQ')} {liveS3.blqCount}/{liveS3.observationCount}{t('（约', ' (about')} {liveS3.blqFractionPct}{t('%）', '%)')}
                      </span>
                    </div>
                    <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                      {(
                        [
                          { id: 'FOCE_I_M1_DROP' as PopPkEstimationMethod, label: t('M1 规则模拟', 'Simulate M1') },
                          { id: 'SAEM_IMP_M3_BLQ' as PopPkEstimationMethod, label: t('M3 规则模拟', 'Simulate M3') },
                        ]
                      ).map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          disabled={s3Locked}
                          aria-pressed={s3Spec.estimationMethod === m.id}
                          onClick={() => update(3, { decision: { ...s3Spec, estimationMethod: m.id } })}
                          className={`rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition ${
                            (s3Spec.estimationMethod ?? 'FOCE_I_M1_DROP') === m.id
                              ? 'border-pharma-600 bg-pharma-700 text-white'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="space-y-2 text-xs leading-relaxed text-slate-700">
                  <p>
                    {t('按所有队列和时点的 BLQ 标记计数。原始比例', 'Count BLQ flags across all cohorts and times. Raw proportion')}
                    {liveS3.m3Required
                      ? t(` ≥ ${STAGE3_RULES.blqPct}%，本关要求选择 M3。`, ` ≥ ${STAGE3_RULES.blqPct}%, so this stage requires M3.`)
                      : t(` < ${STAGE3_RULES.blqPct}%，两种选择均无 M3 加分。`, ` < ${STAGE3_RULES.blqPct}%, so neither option earns an M3 bonus.`)}
                  </p>
                  <details>
                    <summary className="cursor-pointer font-semibold">{t('这些数字如何产生？', 'How are these metrics calculated?')}</summary>
                    <p>{t('两种情景都保留所有记录。高 BLQ 时，M1 将末次预测值上调 8.4%，M3 从目标函数代理值扣减 11.4。扣减不保证最终目标函数更低。此处未拟合删失数据。', 'Both scenarios retain every record. At high BLQ rates, M1 raises the final prediction by 8.4% and M3 subtracts 11.4 from the objective function proxy. The offset does not guarantee a lower objective. No censored model is fitted.')}</p>
                    <p>{t('每个采样时点重新计算浓度。将 ln(观测值 / 预测值) 除以该时点的近似对数标准差，得到教学用标准化残差。目标函数汇总残差平方与对数方差项，每个冗余参数加 3.8。ΔOFV 为当前值减基线值。', 'Recalculate concentration at each sample time. The standardized residual for teaching is ln(observed / predicted) divided by the approximate log SD at that time. The objective sums squared residuals and log variance terms, adding 3.8 per redundant parameter. ΔOFV equals the current value minus baseline.')}</p>
                    <p>{t('ω、κ 与收缩率按选项、冗余参数数目及前序情景模拟。覆盖率按每条预测的模拟区间计数，图中曲线围绕各时点的中位预测绘制。', 'Choices, redundant parameter count and earlier stages determine simulated ω, κ and shrinkage. Coverage counts observations in their simulated intervals. The chart shows bands around median predictions by time.')}</p>
                  </details>
                </div>
                <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-slate-900 p-3 text-white sm:grid-cols-4">
                  <div>
                    <div className="text-[10px] text-slate-400">{t('模拟条件数 κ', 'Simulated condition number κ')}</div>
                    <div className={`font-mono text-xs font-bold ${liveS3.conditionNumber > 1000 ? 'text-rose-400' : liveS3.conditionNumber > 400 ? 'text-amber-300' : 'text-emerald-400'}`}>
                      {liveS3.conditionNumber}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400">{t('模拟 η / ε 收缩率', 'Simulated η / ε shrinkage')}</div>
                    <div className={`font-mono text-xs font-bold ${liveS3.clEtaShrinkagePct > 25 ? 'text-amber-300' : 'text-sky-300'}`}>
                      {liveS3.clEtaShrinkagePct}% / {liveS3.epsShrinkagePct}%
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400">{t('标准化对数残差均值 / SD', 'Standardized log residual mean / SD')}</div>
                    <div className={`font-mono text-xs font-bold ${Math.abs(liveS3.residualMean) < 0.3 ? 'text-emerald-400' : 'text-amber-300'}`}>
                      {liveS3.residualMean} / {liveS3.residualSd}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400">{t('模拟 90% 区间覆盖', 'Simulated 90% coverage')}</div>
                    <div className={`font-mono text-xs font-bold ${liveS3.coveragePct >= 80 ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {liveS3.inside90Count}/{liveS3.observationCount}{t('（', ' (')}{liveS3.coveragePct}{t('%）', '%)')}
                    </div>
                  </div>
                </div>

                {s3Locked ? (
                  <div
                    className={`rounded-xl border p-3 text-xs leading-relaxed ${
                      liveS3.reviewPassed
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                        : 'border-amber-200 bg-amber-50 text-amber-900'
                    }`}
                  >
                    <strong>{t('模型锁定评审回执', 'Model review')}</strong> {liveS3.summaryZh}
                  </div>
                ) : (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-[11px] leading-relaxed text-slate-600">
                    {t('本关分别检查预设因素、ΔOFV、冗余参数和 BLQ 规则。即使识别出全部因素，数值改善也可能不足。锁定后显示综合判定。', 'This stage checks the preset factors, ΔOFV, redundant parameters and BLQ handling separately. Identifying all factors may still leave insufficient numerical improvement. Lock the model to see the combined assessment.')}
                  </div>
                )}
              </div>

              {/* Right: Live CWRES (3 Cohorts) + VPC Percentile Ribbon Chart */}
              <div className="space-y-4 lg:col-span-7">
                <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                  <div className="mb-1 text-xs font-semibold text-slate-700">
                    {t('图 1 · 教学用标准化对数残差随时间变化（蓝=A，红=B，紫=C）', 'Figure 1 · Standardized log residuals over time for teaching (A blue, B red, C purple)')}
                  </div>
                  <div className="h-52 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <ScatterChart margin={{ top: 8, right: 16, bottom: 8, left: 4 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis type="number" dataKey="time_hr" name={t('时间', 'Time')} unit="h" fontSize={10} />
                        <YAxis type="number" dataKey="cwresUpdated" name={t('标准化对数残差', 'Standardized log residual')} domain={[-4, 5]} fontSize={10} />
                        <ZAxis range={[20, 20]} />
                        <Tooltip cursor={{ strokeDasharray: '3 3' }} />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                        <ReferenceLine y={0} stroke="#0f172a" strokeWidth={1.5} />
                        <ReferenceLine y={2} stroke="#94a3b8" strokeDasharray="4 4" />
                        <ReferenceLine y={-2} stroke="#94a3b8" strokeDasharray="4 4" />
                        <Scatter isAnimationActive={false} name={t('队列 A', 'Cohort A')} data={cohortAScatter} fill="#0284c7" fillOpacity={0.55} />
                        <Scatter isAnimationActive={false} name={t('队列 B', 'Cohort B')} data={cohortBScatter} fill="#e11d48" fillOpacity={0.75} />
                        <Scatter isAnimationActive={false} name={t('队列 C', 'Cohort C')} data={cohortCScatter} fill="#7c3aed" fillOpacity={0.75} />
                      </ScatterChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                  <div className="mb-1 text-xs font-semibold text-slate-700">
                    {t('图 2 · 观测与预测中位数、近似 90% 界限', 'Figure 2 · Observed and predicted medians with approximate 90% bounds')} ({asset.physics.doseUnit === 'MBq' ? 'Bq/mL' : 'ng/mL'})
                  </div>
                  <div className="h-52 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart data={liveS3.vpcBins} margin={{ top: 8, right: 16, bottom: 8, left: 4 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis type="number" dataKey="time_hr" unit="h" fontSize={10} domain={[0, 'dataMax']} ticks={liveS3.vpcBins.map(v => v.time_hr)} minTickGap={4} />
                        <YAxis width={46} fontSize={10} />
                        <Tooltip labelFormatter={time => `${time} h`} />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                        <Line isAnimationActive={false} type="linear" dataKey="predP95" name={t('模拟 90% 区间上界', 'Upper 90% bound')} stroke="#93c5fd" strokeWidth={1.5} />
                        <Line isAnimationActive={false} type="linear" dataKey="predP50" name={t('模型预测中位数', 'Median prediction')} stroke="#0284c7" strokeDasharray="4 3" strokeWidth={2} />
                        <Line isAnimationActive={false} type="linear" dataKey="obsP50" name={t('虚拟观测中位数', 'Median simulated observation')} stroke="#0f172a" strokeWidth={2.6} />
                        <Line isAnimationActive={false} type="linear" dataKey="predP05" name={t('模拟 90% 区间下界', 'Lower 90% bound')} stroke="#93c5fd" strokeWidth={1.5} />
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>
                  <p className="text-xs text-slate-600">
                    {t('采样时间', 'Sample times')} · {liveS3.vpcBins.map(bin => bin.time_hr).join(', ')} h
                  </p>
                  <DiagnosticMath out={liveS3} asset={asset} />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              {!s3Locked ? (
                <button
                  onClick={() => {
                    lock(3);
                  }}
                  className="inline-flex items-center gap-2 rounded-xl bg-pharma-700 px-6 py-3 text-xs font-bold text-white hover:bg-pharma-800"
                >
                  {t('🔒 锁定 PopPK 模型并查看本关评审', '🔒 Lock PopPK model and view review')}
                </button>
              ) : (
                <button
                  onClick={() => setStep('STAGE_4')}
                  className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-6 py-3 text-xs font-bold text-white hover:bg-slate-800"
                >
                  {t('进入 Stage 4：跨部门三联突发危机', 'Stage 4 · Three cross-functional decisions')} <ArrowRight className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* STAGE 4: 3 SIMULTANEOUS CROSS-FUNCTIONAL CRISES                     */}
      {/* =================================================================== */}
      {step === 'STAGE_4' && (
        <div className="space-y-5">
          <div className="grid gap-4 lg:grid-cols-3">
            {/* CMC Crisis (Modality-Native!) */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
              <div className="text-xs font-bold text-amber-700">
                {stage4CmcCopy.titleZh}
              </div>
              <p className="rounded-lg bg-amber-50 p-2.5 text-[11px] leading-relaxed text-amber-950">
                {stage4CmcCopy.alertPrefixZh}
              </p>
              <DecisionGroup
                disabled={s4Locked}
                title={stage4CmcCopy.groupTitleZh}
                shuffleKey={seed + 401}
                value={s4Dec.cmcChoice}
                onChange={(v) => update(4, { decision: { ...s4Dec, cmcChoice: v as CmcCrisisChoice } })}
                options={[
                  { id: 'RBA_BRIDGE_POPPK_POOL', label: stage4CmcCopy.optBridgeLabel, desc: stage4CmcCopy.optBridgeDesc },
                  { id: 'BLIND_SAME_DOSE_SWAP', label: stage4CmcCopy.optBlindLabel, desc: stage4CmcCopy.optBlindDesc },
                  { id: 'PAUSE_REMAKE_FFP', label: stage4CmcCopy.optPauseLabel, desc: stage4CmcCopy.optPauseDesc },
                ]}
              />
              {s4Locked && (
                <div className="rounded-lg bg-slate-100 p-2.5 text-[11px] text-slate-800">
                  <strong>{t('仿真结果（偏倚', 'Simulation (bias')} {liveS4.residualExposureBiasPct}{t('%）：', '%)')}</strong> {liveS4.crisisBSummaryZh}
                </div>
              )}
            </div>

            {/* ClinOps Sampling Tolerance */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
              <div className="text-xs font-bold text-indigo-700">
                {t('情景 C · 临床运营团队建议放宽采样窗并减少采样次数', 'Scenario C · Trial operations proposes wider sampling windows and fewer samples')}
              </div>
              <p className="rounded-lg bg-indigo-50 p-2.5 text-[11px] leading-relaxed text-indigo-950">
                {t('研究中心经常无法满足 ±5 分钟的采样窗。临床运营团队建议放宽至 ±30 分钟，将采样次数从 10 次减至 5 次，并让护士填写计划时间以减少数据质疑。', 'Sites frequently miss the ±5 min window. ClinOps proposes ±30 min, reducing 10 samples to 5 and asking nurses to enter nominal times to reduce data queries.')}
              </p>
              <DecisionGroup
                disabled={s4Locked}
                title={t('采样窗与时间记录', 'Sampling windows and time recording')}
                shuffleKey={seed + 402}
                value={s4Dec.clinOpsChoice}
                onChange={(v) => update(4, { decision: { ...s4Dec, clinOpsChoice: v as ClinOpsToleranceChoice } })}
                options={[
                  { id: 'D_OPTIMAL_ACTUAL_TIME', label: t('采用 5 点 D 最优采样设计，将时间窗放宽至 ±30 分钟，要求在电子病例报告表中填写实际时间', 'Allow five D-optimal samples within ±30 min and require actual times in the eCRF'), desc: t('放宽采样窗，同时将实际给药时间和采样时间记录到分钟。', 'Relax the window for protocol deviations but record actual dosing and sampling times to the minute.') },
                  { id: 'ALLOW_NOMINAL_TIME', label: t('允许 ±30 分钟的采样窗，采样 5 次，填写计划时间', 'Allow five samples within ±30 min and accept nominal times'), desc: t('希望减少数据清理工作和采样时间质疑，加快每月的数据库锁定。', 'Aim to reduce data cleaning and queries about sample timing and speed up monthly database locks.') },
                  { id: 'REFUSE_KEEP_STRICT', label: t('保留 ±5 分钟的采样窗和 10 个采样点', 'Keep the ±5 min window and all 10 samples'), desc: t('尽量统一采样时间，便于绘制平均浓度曲线和进行非房室分析。', 'Keep sampling schedules consistent to help plot mean concentration profiles and perform noncompartmental analysis.') },
                ]}
              />
              {s4Locked && (
                <div className="rounded-lg bg-slate-100 p-2.5 text-[11px] text-slate-800">
                  <strong>{t('规则模拟', 'Simulation')}</strong> {t('· Cmax 偏倚', '· Cmax bias')} <strong>{liveS4.cmaxBiasPct}%</strong> | CL η-Shrinkage{' '}
                  <strong className={liveS4.etaShrinkagePct > 25 ? 'text-rose-700' : 'text-emerald-700'}>
                    {liveS4.etaShrinkagePct}%
                  </strong>{' '}
                  · {liveS4.crisisCSummaryZh}
                </div>
              )}
            </div>

            {/* Crisis D: Archetype-Specific Third Escalation */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
              <div className="text-xs font-bold text-rose-700">{campaignDisplayText(stage4ExtraCopy.titleZh)}</div>
              <p className="rounded-lg bg-rose-50 p-2.5 text-[11px] leading-relaxed text-rose-950">
                {stage4ExtraCopy.descZh}
              </p>
              <DecisionGroup
                disabled={s4Locked}
                title={t('专项跨部门定策', 'Team decision')}
                shuffleKey={seed + 403}
                value={s4Dec.extraChoice}
                onChange={(v) => update(4, { decision: { ...s4Dec, extraChoice: v as ExtraCrisisChoice } })}
                options={[
                  { id: 'STRATEGIC_QUANT', label: stage4ExtraCopy.optBest, desc: t('投入定向定量验证与机制拆分，争取在方案层面一劳永逸闭环。', 'Invest in targeted quantitative validation and mechanistic analysis to resolve the issue in the protocol.') },
                  { id: 'COMPROMISE_PASSIVE', label: stage4ExtraCopy.optMid, desc: t('采纳跨部门折中方案，分阶段补足证据以平衡短期时间表。', 'Compromise with other teams and build evidence in stages to protect the near-term schedule.') },
                  { id: 'IGNORE_PUSH_THROUGH', label: stage4ExtraCopy.optBad, desc: t('优先锁定当前临床进度与商业宣称，不额外触发方案修订。', 'Protect the clinical timeline and product claims without a protocol amendment.') },
                ]}
              />
              {s4Locked && (
                <div className="rounded-lg bg-slate-100 p-2.5 text-[11px] text-slate-800">
                  {campaignDisplayText(liveS4.extraCrisisSummaryZh)}
                </div>
              )}
            </div>
          </div>

          {portfolioMode && (
            <div className="rounded-2xl border border-amber-300 bg-amber-50/60 p-5 shadow-sm space-y-3">
              <div className="text-xs font-bold text-amber-900">
                {t('项目资源分配 · 另一项 II 期研究 PMX-SISTER 也需要使用同一中心实验室和生物分析平台', 'Portfolio decision · Phase 2 program PMX-SISTER needs the same central laboratory and bioanalysis capacity')}
              </div>
              <DecisionGroup
                disabled={s4Locked}
                title={t('如何在两个项目之间分配合同研究组织（CRO）和生物分析资源？', 'How will you allocate CRO and bioanalysis resources between programs?')}
                shuffleKey={seed + 455}
                value={portfolioChoice ?? ''}
                onChange={(v) => update(4, { portfolio: v as PortfolioAllocationChoice })}
                options={[
                  {
                    id: 'QUANT_MIDD_SHARE',
                    label: t('两个项目均采用 D 最优稀疏交错采样和 PopPK 分析，将样本量减少 40%，维持原进度', 'Use staggered D-optimal sparse sampling and PopPK to cut sample volume by 40% and keep both programs on time'),
                    desc: t('通过调整采样设计缓解实验室的工作压力，争取两个项目均能按期完成审评。', 'Use pharmacometric design to free shared lab capacity and protect both PDUFA milestones.'),
                  },
                  {
                    id: 'HOARD_FOR_LEAD',
                    label: t('将生物分析和临床运营资源全部用于当前项目，另一项目推迟 9 个月', 'Claim priority for all bioanalysis and ClinOps resources, delaying the other program by 9 months'),
                    desc: t('保证当前项目的进度，但可能影响项目组合的整体价值和跨部门合作。', 'Protect this asset’s timeline at the expense of portfolio value and trust across teams.'),
                  },
                  {
                    id: 'SPLIT_EVENLY_DELAY_BOTH',
                    label: t('保留密集采样，两个项目均分实验室资源，各推迟 4 个月', 'Split capacity equally, retain dense sampling and delay both programs by 4 months'),
                    desc: t('减少内部资源分配争议，但两个项目都将错过原定上市时间，另增加 200 万美元的维持费用。', 'Avoid internal conflict but lose market timing for both programs and spend $2M in extra overhead.'),
                  },
                ]}
              />
              {s4Locked && portfolioOut && (
                <div className="rounded-lg bg-white p-2.5 text-[11px] text-slate-800 ring-1 ring-amber-200">
                  {portfolioOut.summaryZh}
                </div>
              )}
            </div>
          )}

          <div className="flex justify-end gap-2">
            {!s4Locked ? (
              <button
                onClick={() => {
                  lock(4);
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-pharma-700 px-6 py-3 text-xs font-bold text-white hover:bg-pharma-800"
              >
                {t('🔒 锁定三联危机', '🔒 Lock team')}{portfolioMode ? t(' + 双管线组合', ' and portfolio') : ''}{t('决策并估算暴露偏倚', ' decisions and estimate exposure bias')}
              </button>
            ) : (
              <button
                onClick={() => setStep('STAGE_5')}
                className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-6 py-3 text-xs font-bold text-white hover:bg-slate-800"
              >
                {t('进入阶段 5 · 模拟 IIb 期剂量优化与 PTRS', 'Stage 5 · Phase IIb dose optimization and PTRS')} <ArrowRight className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* STAGE 5: VIRTUAL PHASE 2B 4-REGIMEN OPTIMUS & PTRS SIMULATOR        */}
      {/* =================================================================== */}
      {step === 'STAGE_5' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900">
                {t('5A. 比较 IIb 期的 4 个方案，推演 III 期研究', '5A. Four simulated Phase IIb regimens and a Phase III exercise')}
              </h2>
              <span className="text-[11px] text-slate-500">
                {t('累计暴露偏倚', 'Cumulative signed exposure bias')} {evidenceState.signedExposureBiasPct > 0 ? '+' : ''}
                {displayPct(evidenceState.signedExposureBiasPct)} {t('· 综合 ω=', '· Overall ω=')}{displayPct(evidenceState.effectiveUncertaintyOmegaPct)} · {t('补充证据', 'Backfill')} {
                  { STRONG: t('强', 'strong'), MODERATE: t('中等', 'moderate'), DEFICIENT: t('不足', 'deficient') }[evidenceState.backfillEvidenceStrength]
                }
              </span>
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={stage5Arms} barGap={2} margin={{ top: 10, right: 16, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="tier" fontSize={10} interval={0}
                    tickFormatter={(tier: DoseTierV2) => ({
                      LOW: t('低', 'Low'), MID: t('中', 'Mid'), HIGH: t('高', 'High'), MODIFIED: t('调整', 'Mod.'),
                    })[tier]} />
                  <YAxis width={32} domain={[0, 100]} fontSize={11} />
                  <Tooltip labelFormatter={tier => stage5Arms.find(a => a.tier === tier)?.doseLabel ?? tier} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar isAnimationActive={false} dataKey="efficacyPct" name={t('应答率 (%)', 'Response (%)')} fill="#0284c7" maxBarSize={24} radius={[4, 4, 0, 0]} />
                  <Bar isAnimationActive={false} dataKey="grade3ToxPct" name={t('3 级毒性 (%)', 'Grade 3 toxicity (%)')} fill="#e11d48" maxBarSize={24} radius={[4, 4, 0, 0]} />
                  <Line isAnimationActive={false} type="linear" dataKey="ptrsPct" name={t('PTRS 评分', 'PTRS score')} stroke="#6366f1" strokeWidth={2.6} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
            <DoseMath asset={asset} evidence={evidenceState} arm={stage5Arms.find(a => a.tier === s5Dec.selectedTier)!} />
            <div className="space-y-1 rounded-xl border border-indigo-200 bg-indigo-50/60 p-3 text-xs leading-relaxed text-indigo-950">
              <strong>{t('III 期规则模拟 · 两组 1∶1 分配', 'Phase III simulation · Two arms randomized 1∶1')}</strong>
              <p>{t('对照响应率为', 'Control response is')} {PHASE3_RULES.comparatorPct}{t('%。从总 N=', '%. Search total N from ')}{PHASE3_RULES.minTotalN} {t('到', 'to')} {PHASE3_RULES.maxTotalN}{t('，每次增加', ' in steps of')} {PHASE3_RULES.step} {t('人，取预测概率首次达到', ' for the first predictive probability ≥')} {PHASE3_RULES.targetPct}{t('% 的总人数。按未舍入的概率判定。', '% using unrounded probabilities.')}</p>
              <p>{t('把握度和预测成功概率均按总 N = 400 计算。样本量增大能降低标准误，无法消除效应本身的不确定性。PTRS 分数不参与样本量计算。', 'Power and assurance use total N = 400. Larger samples reduce the standard error while uncertainty in the effect remains. The sample size calculation excludes the PTRS score.')}</p>
            </div>
            <div className="overflow-x-auto" role="region" tabIndex={0}
              aria-label={t('剂量方案对比，可横向滚动', 'Dose comparison, scroll horizontally')}>
              <table className="w-full min-w-[650px] text-left text-xs [overflow-wrap:normal]">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] text-slate-500">
                  <tr>
                    <th className="px-2 py-1.5">{t('候选方案', 'Regimen')}</th>
                    <th className="px-2 py-1.5">{t('模拟疗效', 'Efficacy')}</th>
                    <th className="px-2 py-1.5">{t('Gr3 毒性', 'Gr 3 toxicity')}</th>
                    <th className="px-2 py-1.5">{t('PTRS 分', 'PTRS')}</th>
                    <th className="px-2 py-1.5">{t('ITT 响应', 'ITT response')}</th>
                    <th className="px-2 py-1.5">{t('把握度 (400)', 'Power (400)')}</th>
                    <th className="px-2 py-1.5">{t('预测概率 (400)', 'Predictive probability (400)')}</th>
                    <th className="min-w-40 px-2 py-1.5">{t('总 N 搜索结果', 'Total N search')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono">
                  {stage5Arms.map((a) => (
                    <tr key={a.tier} className={s5Dec.selectedTier === a.tier ? 'bg-pharma-50/80' : ''}>
                      <td className="px-2 py-1.5 font-sans font-bold text-slate-900">{a.doseLabel}</td>
                      <td className="px-2 py-1.5 text-sky-700 font-semibold">{displayPct(a.efficacyPct)}</td>
                      <td className="px-2 py-1.5 text-rose-700 font-semibold">{displayPct(a.grade3ToxPct)}</td>
                      <td className="px-2 py-1.5 text-slate-700">{Number.isFinite(a.ptrsPct) ? a.ptrsPct : '—'}</td>
                      <td className="px-2 py-1.5 text-slate-700">{displayPct(a.expectedIttPct)}</td>
                      <td className="px-2 py-1.5 text-slate-700">{displayPct(a.phase3PowerAtN400Pct)}</td>
                      <td className="px-2 py-1.5 text-slate-700">{displayPct(a.bayesianAssurancePct)}</td>
                      <td className="px-2 py-1.5 font-sans text-slate-700"><Phase3Result plan={a} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5 space-y-4">
            <h2 className="text-sm font-bold text-slate-900">{t('5B. 锁定注册给药方案与 Project Optimus 架构', '5B. Choose the registration regimen and Project Optimus design')}</h2>
            <DecisionGroup
              title={t('选择推进至注册性 III 期的目标方案', 'Select a regimen for pivotal Phase III')}
              value={s5Dec.selectedTier}
              onChange={(v) => update(5, { decision: { ...s5Dec, selectedTier: v as DoseTierV2 } })}
              options={stage5Arms.map((a) => ({
                id: a.tier,
                label: `[${a.tier}] ${a.doseLabel}`,
                desc: a.phase3PlanStatus === 'INVALID_INPUT'
                  ? t('输入不足或无效', 'Insufficient or invalid inputs')
                  : t(`模拟疗效 ${displayPct(a.efficacyPct)} | Gr3 毒 ${displayPct(a.grade3ToxPct)} | PTRS ${a.ptrsPct} 分 | 净效用 ${a.netUtility}`, `Efficacy ${displayPct(a.efficacyPct)} | Gr 3 toxicity ${displayPct(a.grade3ToxPct)} | PTRS ${a.ptrsPct} | Net utility ${a.netUtility}`),
              }))}
            />
            <DecisionGroup
              title={t('EOP2 注册试验架构', 'EOP2 pivotal trial design')}
              shuffleKey={seed + 501}
              value={s5Dec.optimusDesign}
              onChange={(v) => update(5, { decision: { ...s5Dec, optimusDesign: v as Stage5Decisions['optimusDesign'] } })}
              options={[
                { id: 'RANDOMIZED_2_DOSE_SEAMLESS', label: t('两个剂量组的随机无缝 II/III 期设计', 'Seamless randomized phase 2/3 design with two doses'), desc: t('先随机比较两个剂量组的长期耐受性和客观缓解率，期中选择剂量后进入确证性 III 期。', 'Randomize between two doses to assess longitudinal tolerability and ORR. Select at interim and continue into confirmatory Phase III.') },
                { id: 'SINGLE_ARM_MTD', label: t('单臂加速批准路径 + 承诺上市后剂量 PMR', 'Single-arm accelerated approval with a dose optimization PMR'), desc: t('以最高表面 ORR 最快速度递交 AA 抢占先发窗口，上市后再行低剂量验证。', 'File early using the highest apparent ORR and verify lower doses after approval.') },
                { id: 'STANDALONE_3_DOSE', label: t('独立三剂量随机 II 期后再启动确证性 III 期', 'Separate randomized three-dose Phase II before confirmatory Phase III'), desc: t('完整勾勒低/中/高三档剂量-反应全貌后再单独锁版 III 期方案。', 'Characterize the low, middle and high dose response before finalizing a separate Phase III protocol.') },
              ]}
            />
            <button
              onClick={() => {
                lock(5);
                setStep('STAGE_6');
              }}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-pharma-700 py-3 text-xs font-bold text-white hover:bg-pharma-800"
            >
              {t('确认注册方案，进入阶段 6 的六项临床药理评估', 'Lock the regimen and open Stage 6 · Clinical pharmacology')} <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* STAGE 6: 6-PILLAR CLINICAL PHARMACOLOGY & GLOBAL LABELING MATRIX    */}
      {/* =================================================================== */}
      {step === 'STAGE_6' && (
        <div className="space-y-5">
          {s5Out && (
            <div className="rounded-xl border border-pharma-200 bg-pharma-50/70 p-3.5 text-xs text-pharma-950">
              <strong>{t('Stage 5 回执', 'Stage 5 results')}</strong> {s5Out.summaryZh}
              <p className="mt-1">{t('III 期样本量推演 ·', 'Phase III sample size ·')} <Phase3Result plan={s5Out.selectedArm} /></p>
            </div>
          )}

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-slate-900">
                {t('阶段 6 · NDA/BLA 的临床药理评估与多区域申报', 'Stage 6 · Clinical pharmacology and multiregional filing for an NDA or BLA')}
              </h2>
              <div className="flex flex-wrap gap-2 font-mono text-xs">
                <span className="rounded bg-slate-100 px-2 py-1">fm={asset.physics.fmMajorPathway}</span>
                <span className="rounded bg-slate-100 px-2 py-1">fe_renal={asset.physics.feRenal}</span>
                <span className="rounded bg-slate-100 px-2 py-1">fu={asset.physics.humanFu}</span>
                <span className="rounded bg-slate-100 px-2 py-1">hERG={asset.physics.hergMarginRatio}×</span>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              <DecisionGroup
                title={stage6PillarCopy.ddiTitleZh}
                shuffleKey={seed + 601}
                value={s6Dec.ddiStrategy}
                onChange={(v) => update(6, { decision: { ...s6Dec, ddiStrategy: v as Stage6Decisions['ddiStrategy'] } })}
                options={stage6PillarCopy.ddiOptions}
              />
              <DecisionGroup
                title={stage6PillarCopy.qtcTitleZh}
                shuffleKey={seed + 602}
                value={s6Dec.qtcStrategy}
                onChange={(v) => update(6, { decision: { ...s6Dec, qtcStrategy: v as Stage6Decisions['qtcStrategy'] } })}
                options={stage6PillarCopy.qtcOptions}
              />
              <DecisionGroup
                title={stage6PillarCopy.renalTitleZh}
                shuffleKey={seed + 603}
                value={s6Dec.renalStrategy}
                onChange={(v) => update(6, { decision: { ...s6Dec, renalStrategy: v as Stage6Decisions['renalStrategy'] } })}
                options={[
                  { id: 'UNBOUND_RENAL_POPPK', label: t('用 PopPK 和游离药物暴露评估中重度肾功能不全患者', 'Use PopPK and unbound exposure to assess moderate to severe renal impairment'), desc: t('III 期纳入中度肾功能不全患者，测定游离浓度，为说明书第 8.6 节提供依据。', 'Include patients with moderate renal impairment in phase 3 and measure unbound concentrations to inform Section 8.6.') },
                  { id: 'EXCLUDE_MOD_SEVERE_RI', label: t('排除中重度肾功能不全患者，仅提交肾功能正常人群的数据', 'Exclude moderate to severe impairment and file with normal renal function data alone'), desc: t('降低人群异质性，减少基础肾脏疾病对不良事件解读的干扰。', 'Reduce heterogeneity and limit confounding from underlying kidney disease when interpreting adverse events.') },
                ]}
              />
              <DecisionGroup
                title={stage6PillarCopy.hepaticTitleZh}
                shuffleKey={seed + 604}
                value={s6Dec.hepaticStrategy}
                onChange={(v) => update(6, { decision: { ...s6Dec, hepaticStrategy: v as Stage6Decisions['hepaticStrategy'] } })}
                options={[
                  { id: 'UNBOUND_HEPATIC_2026', label: t('实测游离分数 fu，依据游离药物 AUC 选择商业片剂规格', 'Measure fu and use unbound AUC to select commercial tablet strengths'), desc: t('在伴低白蛋白血症的 Child–Pugh B/C 级患者中测定游离药物暴露，评估是否需要调量。', 'Use measured unbound exposure ratios to guide dose adjustment in Child–Pugh B/C hypoalbuminemia.') },
                  { id: 'TOTAL_EXPOSURE_ONLY', label: t('根据血浆总药物 AUC 的几何均值比调整剂量', 'Adjust by the geometric mean ratio of total plasma AUC'), desc: t('用 LC–MS/MS 测定总药物浓度，比较肝功能正常与肝功能不全组的 AUC。', 'Use LC-MS/MS total concentrations to compare AUC in normal and impaired hepatic function.') },
                ]}
              />
              <DecisionGroup
                title={t('5. 儿科外推（ICH E11A）', '5. Pediatric extrapolation (ICH E11A)')}
                shuffleKey={seed + 605}
                value={s6Dec.pediatricStrategy}
                onChange={(v) => update(6, { decision: { ...s6Dec, pediatricStrategy: v as Stage6Decisions['pediatricStrategy'] } })}
                options={[
                  { id: 'ICH_E11A_ALLOMETRY_IPSP', label: t('在 II 期结束会议前准备按体重分层的异速缩放方案，纳入相应的儿科研究计划（美国 iPSP 或欧盟 PIP）', 'Prepare an allometric weight-band approach before the end-of-phase 2 meeting for the US iPSP or EU PIP, as applicable'), desc: t('及早与 FDA 和 EMA 讨论暴露匹配和外推依据。儿科独占期有另外的法定条件。', 'Discuss exposure matching and extrapolation with FDA and EMA early. Pediatric exclusivity has separate legal requirements.') },
                  { id: 'DEFER_PEDIATRIC_LATE', label: t('申请推迟儿科研究，优先完成成人适应症申报', 'Request pediatric deferral to focus on initial adult approval'), desc: t('先集中资源完成成人适应症的研究，再开始儿科研究。', 'Prioritize all clinical resources for the adult launch before starting pediatric work.') },
                ]}
              />
              <DecisionGroup
                title={t('6. 多区域临床试验与药物基因组学（ICH E17）', '6. Global MRCT/PGx (ICH E17)')}
                shuffleKey={seed + 606}
                value={s6Dec.mrctStrategy}
                onChange={(v) => update(6, { decision: { ...s6Dec, mrctStrategy: v as Stage6Decisions['mrctStrategy'] } })}
                options={[
                  { id: 'ICH_E17_UNIFIED_PGX', label: t('各地区采用统一起始剂量，前瞻性检测两个药物基因组学位点，并统一支持治疗', 'Use one global starting dose with prospective two-locus PGx and consistent supportive care'), desc: t('用协变量分析区分内在和外在因素，评估合并分析各地区 III 期主要终点的合理性。', 'Assess intrinsic and extrinsic factors as covariates to judge whether pooling the phase 3 primary endpoint across regions is appropriate.') },
                  { id: 'REGIONAL_SPLIT_DOSE', label: t('在东亚（含日本）单独采用较低一档的起始剂量，并开展桥接研究', 'Start one dose level lower in East Asia, including Japan, and bridge separately'), desc: t('按地区管理剂量，回应研究者对低体重人群耐受性的担忧。', 'Address local investigator concerns about tolerability in lower-weight patients through regional dosing.') },
                ]}
              />
            </div>

            <div className="flex justify-end">
              <button
                onClick={() => {
                  lock(6);
                  setStep('STAGE_7');
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-pharma-700 px-6 py-3 text-xs font-bold text-white hover:bg-pharma-800"
              >
                {t('提交 NDA/BLA，进入阶段 7 的 FDA 限时问询', 'Submit NDA/BLA and open Stage 7 · 48-hour FDA requests')} <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* STAGE 7: DYNAMIC 48-HOUR FDA IR & LABELING NEGOTIATION              */}
      {/* =================================================================== */}
      {step === 'STAGE_7' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-4 text-xs text-rose-950">
            <div className="flex items-center gap-2 font-bold">
              <Mail className="h-4 w-4 text-rose-700" />
              {t('模拟申报第 180 天。根据之前各阶段的结果，你收到了 3 项 FDA 问询，需在 48 小时内答复。', 'Day 180 of the simulated NDA/BLA review. Based on earlier decisions, you have 48 hours to respond to three FDA requests.')}
            </div>
          </div>

          <div className="space-y-4">
            {stage7Irs.map((ir) => (
              <div key={ir.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded bg-slate-900 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                    {ir.discipline}
                  </span>
                  <span className="font-mono text-[11px] font-semibold text-rose-700">{t('48 小时内答复', 'Respond within 48 hours')}</span>
                </div>
                <div className="font-mono text-xs font-bold text-slate-900">{ir.subjectEn}</div>
                <p className="text-xs leading-relaxed text-slate-600">{campaignDisplayText(ir.bodyZh)}</p>
                <DecisionGroup
                  title={t('选择书面答复方案', 'Choose a written response')}
                  shuffleKey={seed + 700 + ir.id.length}
                  value={s7Resp[ir.id as keyof typeof s7Resp]}
                  onChange={(v) =>
                    update(7, { responses: { ...s7Resp, [ir.id]: v } })
                  }
                  options={ir.options}
                />
              </div>
            ))}
          </div>

          {/* Stage 7B: Interactive USPI Section 2 / 7 / 8.6-8.7 Redline Audit */}
          <div className="rounded-2xl border border-indigo-200 bg-indigo-50/40 p-5 shadow-sm space-y-4">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-900">
                <FileText className="h-4 w-4 text-indigo-700" />
                {t('阶段 7B · 审核美国处方信息（USPI）草案', 'Stage 7B · Review the draft US prescribing information (USPI)')}
              </div>
              <p className="mt-0.5 text-xs text-slate-600">
                {t('核对拟写入美国处方信息的 3 条定量依据。逐项判断数值是否成立，提交后查看复算过程。', 'Check three calculations supporting the draft label. Flag any incorrect values. You can review the arithmetic after submission.')}
              </p>
              <p className="mt-1 text-xs text-slate-600">
                {t('各题独立，假设线性药代动力学，其他条件不变。', 'Treat each calculation separately. Assume linear PK and hold other inputs fixed.')}
                {asset.physics.doseUnit === 'mg/kg' && t('按体重给药时用 70 kg。', ' Use 70 kg for weight-based doses.')}
                {asset.physics.doseUnit === 'MBq' && t('放射性情景使用表观总清除率，活度暴露不代表器官吸收剂量。', ' Use apparent total clearance. Activity exposure does not measure organ absorbed dose.')}
              </p>
            </div>
            <div className="grid gap-3 lg:grid-cols-3">
              {uspiClauses.map((clause) => (
                <div key={clause.id} className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-3.5 space-y-3">
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-bold text-indigo-800">{clause.sectionLabel}</div>
                    <p className="rounded-lg bg-slate-50 p-2.5 font-mono text-xs leading-relaxed text-slate-800">
                      {clause.draftText}
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      [
                        { id: 'APPROVE_AS_WRITTEN' as UspiAuditAction, label: t('核准原稿 (无误)', 'Approve as written') },
                        { id: 'REDLINE_FIX_ERROR' as UspiAuditAction, label: t('标红纠错 (有缺陷)', 'Flag an error') },
                      ]
                    ).map((btn) => (
                      <button
                        key={btn.id}
                        type="button"
                        onClick={() => update(7, { uspi: { ...uspiActions, [clause.id]: btn.id } })}
                        className={`rounded-lg border px-2 py-1.5 text-[11px] font-bold transition ${
                          uspiActions[clause.id] === btn.id
                            ? btn.id === 'REDLINE_FIX_ERROR'
                              ? 'border-rose-600 bg-rose-600 text-white'
                              : 'border-emerald-600 bg-emerald-600 text-white'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {btn.label}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end">
            <button
              onClick={() => {
                lock(7);
                setStep('STAGE_8');
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-sm font-bold text-white shadow-sm hover:bg-emerald-700"
            >
              <Sparkles className="h-4 w-4" />
              {t('提交问询答复和 USPI 审核意见，查看最终审评结果', 'Submit your responses and USPI review to see the final decision')}
            </button>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* STAGE 8: FDA ACTION LETTER, USPI PREVIEW & GROUND-TRUTH REVEAL      */}
      {/* =================================================================== */}
      {step === 'STAGE_8' && finalScorecard && (
        <div className="space-y-5">
          <div
            className={`rounded-2xl border p-6 shadow-sm ${
              finalScorecard.verdict === 'FIRST_CYCLE_CLEAN_APPROVAL'
                ? 'border-emerald-300 bg-gradient-to-r from-emerald-50 to-teal-50 text-emerald-950'
                : finalScorecard.verdict === 'APPROVAL_WITH_PMR' || finalScorecard.verdict === 'APPROVAL_WITH_LIMITATIONS'
                ? 'border-amber-300 bg-gradient-to-r from-amber-50 to-yellow-50 text-amber-950'
                : 'border-rose-300 bg-gradient-to-r from-rose-50 to-red-50 text-rose-950'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider">
                  <Award className="h-4 w-4" />
                  {t('FDA PDUFA Action Letter · 终审战绩与商业价值裁决', 'FDA PDUFA action letter · Final results and commercial value')}
                </div>
                <h2 className="mt-1 text-2xl font-extrabold">{finalScorecard.verdictTitleZh}</h2>
                <p className="mt-1 max-w-3xl text-xs leading-relaxed opacity-90">
                  {finalScorecard.verdictSubtitleZh}
                </p>
              </div>
              <div className="flex items-center gap-4">
                <div className="text-right">
                  <div className="inline-flex items-center gap-1 text-[11px] font-semibold">
                    <TrendingUp className="h-3.5 w-3.5" /> {t('假设获批后的模拟峰值销售', 'Simulated peak sales if approved')}
                  </div>
                  <div className="font-mono text-2xl font-black">${finalScorecard.peakSalesEstimateB}B / yr</div>
                </div>
                <div className="text-right">
                  <div className="text-[11px] font-semibold">{t('综合总分', 'Total score')}</div>
                  <div className="font-mono text-2xl font-black">{finalScorecard.overallScore}/100</div>
                </div>
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-900 font-mono text-3xl font-black text-amber-300 shadow">
                  {finalScorecard.letterGrade}
                </div>
              </div>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-5">
              <AxisBar label={t('科学/定量建模', 'Science and modeling')} score={finalScorecard.axes.scientificAccuracy} />
              <AxisBar label={t('FDA 监管合规', 'FDA compliance')} score={finalScorecard.axes.regulatoryCompliance} />
              <AxisBar label={t('跨部门领导力', 'Team leadership')} score={finalScorecard.axes.crossFunctionalLeadership} />
              <AxisBar label={t('时间预算效率', 'Time and budget')} score={finalScorecard.axes.efficiencyScore} />
              <AxisBar label={t('商业标签价值', 'Label value')} score={finalScorecard.axes.commercialValue} />
            </div>
          </div>

          {/* Simulated USPI Label Box */}
          <div className="rounded-2xl border border-slate-200 bg-slate-950 p-5 text-slate-100 shadow-sm">
            <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-400">
              <FileText className="h-4 w-4" />
              {t('USPI 模拟审阅记录（Sections 2, 7, 8.6/8.7 & 12.3）', 'Simulated USPI review (Sections 2, 7, 8.6/8.7 and 12.3)')}
            </div>
            <pre className="whitespace-pre-wrap font-mono text-xs leading-relaxed text-slate-200">
              {finalScorecard.uspiLabelSnippetEn}
            </pre>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-7 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <BarChart3 className="h-4 w-4 text-pharma-700" />
                {t('模拟审评意见与商业情景分析', 'Simulated review and commercial scenario')}
              </div>
              {finalScorecard.disciplineReviews.map((rev) => (
                <div key={rev.discipline} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900">{rev.discipline}</span>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${rev.status === 'PASS' ? 'bg-emerald-100 text-emerald-800' : rev.status === 'CONDITIONAL' ? 'bg-amber-100 text-amber-800' : 'bg-rose-100 text-rose-800'}`}>
                      {rev.status}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600">{rev.commentZh}</p>
                </div>
              ))}
              {s7Out && (
                <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-700 space-y-2">
                  <div>
                    <strong>{t('Stage 7 48h IR 谈判总评：', 'Stage 7 · 48-hour responses')}</strong> {s7Out.summaryZh}
                  </div>
                  {s7Out.irAudits.map((aud) => (
                    <div
                      key={aud.id}
                      className={`rounded-lg px-2.5 py-1.5 text-[11px] ${
                        aud.status === 'WON_QUANT'
                          ? 'bg-emerald-50 text-emerald-900'
                          : aud.status === 'CONCEDED_PMR'
                          ? 'bg-amber-50 text-amber-900'
                          : 'bg-rose-50 text-rose-900'
                      }`}
                    >
                      <span className="font-mono font-bold">[{aud.id}]</span> {aud.noteZh}
                    </div>
                  ))}
                </div>
              )}

              {uspiOut && (
                <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-3 text-xs text-indigo-950 space-y-1.5">
                  <div>
                    <strong>{t('Stage 7B USPI 标审挑错成绩（', 'Stage 7B · USPI review (')}{uspiOut.correctCount}/{uspiOut.totalClauses}{t('）：', ')')}</strong> {uspiOut.summaryZh}
                  </div>
                  {uspiOut.clauseAudits.map((ca) => (
                    <div
                      key={ca.id}
                      className={`rounded-lg px-2.5 py-1.5 text-[11px] ${
                        ca.isCorrect ? 'bg-emerald-50 text-emerald-900' : 'bg-rose-50 text-rose-900'
                      }`}
                    >
                      <strong>{ca.sectionLabel}{t('：', ' · ')}</strong> {ca.verdictZh}
                    </div>
                  ))}
                </div>
              )}

              <div className="space-y-1 rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-800">
                <h3 className="font-bold">{t('模拟事件明细 · 共', 'Simulation events ·')} {finalScorecard.pmrCount} {t('项 PMR', ' PMRs')}</h3>
                {finalScorecard.pmrEvents.map((event) => (
                  <p key={event.source}>{event.source} · {campaignDisplayText(event.reasonZh)}{t('（', ' (')}{event.count} {t('项）', ')')}</p>
                ))}
                <p>{t('已记录暂停事件', 'Recorded holds')} {evidenceState.holdEvents.length} {t('次', ' total')}
                  {evidenceState.holdEvents.map((event) => (
                    <span key={event}> · {event === 'STAGE1_CLINICAL_HOLD' ? t('Stage 1 临床暂停', 'Stage 1 clinical hold') : t('Stage 5 补充数据暂停', 'Stage 5 hold for more data')}</span>
                  ))}
                </p>
              </div>

              {/* Cross-Stage Causal Inference Audit Trace */}
              {finalScorecard.evidenceState.causalChainTrace.length > 0 && (
                <div className="rounded-xl border border-pharma-200 bg-pharma-50/40 p-3.5 space-y-2">
                  <div className="text-xs font-bold text-pharma-950">
                    {t('本局证据链复盘（Stage', 'Evidence review (Stage')} {start.first} {t('→ Stage 8）', '→ Stage 8)')}
                  </div>
                  {finalScorecard.evidenceState.causalChainTrace.map((tr, idx) => (
                    <div
                      key={idx}
                      className={`rounded-lg border p-2.5 text-[11px] leading-relaxed ${
                        tr.severity === 'POSITIVE'
                          ? 'border-emerald-200 bg-emerald-50/70 text-emerald-950'
                          : tr.severity === 'WARNING'
                          ? 'border-amber-200 bg-amber-50/70 text-amber-950'
                          : 'border-rose-200 bg-rose-50/70 text-rose-950'
                      }`}
                    >
                      <div className="font-bold">
                        {campaignDisplayText(tr.stage)}{t('：', ' · ')}{campaignDisplayText(tr.eventZh)}
                      </div>
                      <div className="mt-0.5 opacity-90">{t('↳ 下游传导效应：', '↳ Downstream impact ')}{campaignDisplayText(tr.downstreamImpactZh)}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-indigo-200 bg-indigo-50/40 p-5 shadow-sm lg:col-span-5 space-y-2.5">
              <div className="flex items-center gap-2 text-sm font-bold text-indigo-950">
                <Eye className="h-4 w-4 text-indigo-700" />
                {t('回顾本局预设参数（#', 'Run parameters (#')}{seed}{t('）', ')')}
              </div>
              <RevealRow label={t('预设人体 CL / V', 'Preset human CL / V')} value={t(`CL = ${asset.physics.humanCl_Lhr} L/hr (预测 ${asset.allometricPrediction.predictedHumanCl_Lhr}) · V = ${asset.physics.humanV_L} L`, `CL = ${asset.physics.humanCl_Lhr} L/h (predicted ${asset.allometricPrediction.predictedHumanCl_Lhr}) · V = ${asset.physics.humanV_L} L`)} />
              <RevealRow label={t('SAD/MAD 生成参数 β', 'SAD/MAD exponent β')} value={`β = ${asset.physics.dosePropBetaTrue}`} />
              <RevealRow label={t('Stage 3 Cohort B 隐藏真因', 'Stage 3 · Hidden factor in cohort B')} value={`${confounders[asset.physics.cohortBConfounder]} (${asset.physics.cohortBMagnitude}×)`} />
              <RevealRow label={t('Stage 3 Cohort C 隐藏真因', 'Stage 3 · Hidden factor in cohort C')} value={`${confounders[asset.physics.cohortCConfounder]} (${asset.physics.cohortCMagnitude}×)`} />
              <p className="text-xs text-slate-600">
                {t('清除相关因素的倍数表示暴露比，计算浓度时用 CL 除以该倍数。肾功能分层的相关性不能单独证明药物经肾排泄。', 'For clearance effects the multiplier is an exposure ratio. Divide CL by it when predicting concentrations. An association with renal function alone cannot establish renal excretion.')}
              </p>
              <RevealRow label={t('最优目标剂量 vs 你的选择', 'Target dose vs your choice')} value={t(`预设目标 ${asset.physics.trueOptimalDose_mg} ${asset.physics.doseUnit} · 你选择 ${s5Out?.selectedArm.doseLabel}`, `Target ${asset.physics.trueOptimalDose_mg} ${asset.physics.doseUnit} · Selected ${s5Out?.selectedArm.doseLabel}`)} />
              <RevealRow label={t('总耗时 / 经费 / PMR', 'Time / budget / PMRs')} value={t(`${finalScorecard.totalMonths} 月 · $${finalScorecard.totalBudgetM}M · ${finalScorecard.pmrCount} 项 PMR`, `${finalScorecard.totalMonths} mo · $${finalScorecard.totalBudgetM}M · ${finalScorecard.pmrCount} PMRs`)} />

              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={handleExportReplay}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-pharma-700 py-3 text-xs font-bold text-white hover:bg-pharma-800"
                >
                  <Download className="h-4 w-4" />
                  {t('导出战报 JSON', 'Export run JSON')}
                </button>
                <button
                  onClick={rollNewSeed}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-slate-900 py-3 text-xs font-bold text-white hover:bg-slate-800"
                >
                  <Dices className="h-4 w-4 text-amber-300" />
                  {t('开启新一局', 'New run')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const ReplaySteps: React.FC<{ replay: Extract<ImportedCampaign, { schemaVersion: 'WAR_ROOM_V5' }> }> = ({ replay }) => {
  const t = useText();
  const language = useLanguage();
  const [index, setIndex] = useState(0);
  const action = replay.actions[index];
  const run = useMemo(() => runCampaign(replay, replay.actions.slice(0, index + 1), language), [replay, index, language]);
  const feedback = [
    '', run.stage1?.summaryZh, run.stage2?.summaryZh, run.stage3?.summaryZh,
    [run.stage4?.crisisBSummaryZh, run.stage4?.crisisCSummaryZh, run.stage4?.extraCrisisSummaryZh,
      run.portfolioOutcome?.summaryZh].filter(Boolean).join(' '),
    run.stage5?.summaryZh, run.stage6?.summaryZh,
    [run.stage7?.summaryZh, run.uspiAudit?.summaryZh].join(' '),
  ][action.stage];
  return (
    <div className="rounded-lg bg-white p-3 text-slate-800">
      <div className="flex flex-wrap gap-2">
        {replay.actions.map(({ stage }, i) => (
          <button key={stage} type="button" aria-pressed={i === index} onClick={() => setIndex(i)}
            className={i === index ? 'font-bold text-pharma-800 underline' : 'text-slate-600'}>
            {t('阶段', 'Stage')} {stage}
          </button>
        ))}
      </div>
      <p className="my-2">{feedback && campaignDisplayText(feedback)}</p>
      <p>{t('累计', 'Total')} {run.hud.months} {t('月 · $', 'mo · $')}{run.hud.budget}{t('M · 模型可信度积分', 'M · Model credibility')} {run.hud.modelCred}</p>
      <details><summary className="cursor-pointer">{t('查看原始选择', 'View original choices')}</summary>
        <pre className="overflow-x-auto">{JSON.stringify(action, null, 2)}</pre>
      </details>
      <CampaignGuide step={8} config={replay} actions={replay.actions} asset={run.asset} />
    </div>
  );
};

const HudStat: React.FC<{
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  tone: 'sky' | 'amber' | 'emerald' | 'rose';
}> = ({ icon: Icon, label, value, tone }) => {
  const toneColor = {
    sky: 'text-[#1967d2]',
    amber: 'text-[#b06000]',
    emerald: 'text-[#137333]',
    rose: 'text-[#c5221f]',
  }[tone];
  return (
    <div className="rounded-2xl border border-[#dadce0] bg-white px-3.5 py-2.5 shadow-sm">
      <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#5f6368]">
        <Icon className={`h-3.5 w-3.5 ${toneColor}`} />
        {label}
      </div>
      <div className={`mt-1 font-mono text-base font-semibold ${toneColor}`}>{value}</div>
    </div>
  );
};

const DecisionGroup: React.FC<{
  title: string;
  value: string;
  onChange: (val: string) => void;
  options: Array<{ id: string; label: string; desc: string }>;
  shuffleKey?: number;
  disabled?: boolean;
}> = ({ title, value, onChange, options, shuffleKey, disabled }) => {
  const ordered = useMemo(() => {
    if (shuffleKey === undefined) return options;
    const arr = [...options];
    let s = (shuffleKey >>> 0) || 1;
    for (let i = arr.length - 1; i > 0; i--) {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      const j = s % (i + 1);
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }, [options, shuffleKey]);

  return (
    <div className="space-y-1.5">
      <div className="text-xs font-bold text-slate-800">{title}</div>
      <div className="space-y-1.5">
        {ordered.map((opt) => {
          const active = value === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              disabled={disabled}
              aria-pressed={active}
              onClick={() => onChange(opt.id)}
              className={`w-full rounded-xl border p-2.5 text-left transition ${
                active
                  ? 'border-pharma-600 bg-pharma-50/80 ring-1 ring-pharma-500/30'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <div className="text-xs font-bold text-slate-900">{opt.label}</div>
              <div className="mt-0.5 text-[11px] leading-snug text-slate-500">{opt.desc}</div>
            </button>
          );
        })}
      </div>
    </div>
  );
};

const AxisBar: React.FC<{ label: string; score: number }> = ({ label, score }) => (
  <div className="rounded-xl bg-white/75 p-2.5 ring-1 ring-black/5">
    <div className="flex items-center justify-between text-[11px] font-bold">
      <span>{label}</span>
      <span className="font-mono">{score}</span>
    </div>
    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-200">
      <div
        className={`h-full rounded-full ${score >= 75 ? 'bg-emerald-600' : score >= 55 ? 'bg-amber-500' : 'bg-rose-500'}`}
        style={{ width: `${score}%` }}
      />
    </div>
  </div>
);

const RevealRow: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div className="rounded-lg bg-white/90 px-3 py-2 ring-1 ring-indigo-100">
    <div className="text-[10px] font-bold uppercase tracking-wide text-indigo-600">{label}</div>
    <div className="mt-0.5 text-xs font-medium text-slate-900">{value}</div>
  </div>
);
