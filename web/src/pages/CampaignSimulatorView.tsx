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
  ARCHETYPE_CATALOG,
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
  exportCampaignRun, importCampaignRun, initialCampaignDrafts, lockCampaignStage, reopenCampaignStage, runCampaign,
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

const CONFOUNDER_ZH: Record<string, string> = {
  FORMULATION_SHIFT: '商业剂型/工艺批切换引起 F_rel 相对生物利用度偏移',
  FOOD_EFFECT_FED: '临床站点改为餐后服药引发强正食物效应',
  METABOLIC_OR_ADA_CL_SHIFT: 'CYP3A4 抑制 / UGT1A1 弱代谢 / 高滴度 ADA 引发清除率偏移',
  WEIGHT_OR_RENAL_CL_SHIFT: '显著体重/肾功能（中度肾损或 ICU ARC）改变清除率',
  BIOANALYTICAL_ASSAY_DRIFT: '未交叉验证的区域 CRO 生物分析实验室系统测定偏倚',
  NONLINEAR_SAT_OR_TMDD: '低剂量 TMDD 靶点介导非线性清除/高剂量饱和',
};

function displayPct(pct: number | null): string {
  if (pct == null || !Number.isFinite(pct)) return '—';
  const rounded = Number(pct.toFixed(2));
  // Keep just-missed targets distinguishable from exact equality.
  for (const edge of [PHASE3_RULES.targetPct, PHASE3_RULES.comparatorPct]) {
    if (rounded === edge && pct !== edge) return `${pct < edge ? '<' : '>'}${edge}%`;
  }
  return `${rounded}%`;
}

function Phase3Result({ plan }: { plan: Phase3Plan }) {
  const { phase3PlanStatus, expectedIttPct, recommendedPhase3N, assuranceAtRecommendedNPct } = plan;
  if (phase3PlanStatus === 'REACHED' && recommendedPhase3N != null && assuranceAtRecommendedNPct != null) {
    return (
      <span className="font-bold text-emerald-700">
        达标 · 总 N={recommendedPhase3N}（每组 {recommendedPhase3N / 2}） · 回代 {displayPct(assuranceAtRecommendedNPct)}
      </span>
    );
  }
  if (phase3PlanStatus === 'OUT_OF_RANGE') {
    return <span>范围内未达标 · 总 N={PHASE3_RULES.maxTotalN} 时为 {displayPct(plan.assuranceAtMaxNPct)}</span>;
  }
  if (phase3PlanStatus === 'UNREACHABLE' && expectedIttPct != null) {
    return (
      <span>
        模型下不可达 · {expectedIttPct <= PHASE3_RULES.comparatorPct
          ? 'ITT 响应未超过对照'
          : `保留不确定性后的概率极限为 ${displayPct(plan.assuranceLimitPct)}`}
      </span>
    );
  }
  return <span>输入不足或无效，无法计算</span>;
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
  const { archetype, seed, difficulty, startStage, portfolioMode } = config;
  const start = CAMPAIGN_STARTS[startStage];
  const [step, setStep] = useState<ActiveStep>('SETUP');
  const [copiedWarRoomUrl, setCopiedWarRoomUrl] = useState(false);
  const [manualShareUrl, setManualShareUrl] = useState('');
  const [importedReplay, setImportedReplay] = useState<ImportedCampaign | null>(null);
  const [importErrorZh, setImportErrorZh] = useState('');
  const [runId, setRunId] = useState('');
  const lastRecordedKeyRef = useRef('');

  const [actions, setActions] = useState<CampaignAction[]>([]);
  const {
    asset, stage1: s1Out, stage2: s2Out, stage3: s3Out, stage4: s4Out, stage5: s5Out,
    stage6: s6Out, stage7: s7Out, uspiAudit: uspiOut, portfolioOutcome: portfolioOut,
    stage7Irs, uspiClauses, evidenceState, hud, scorecard: finalScorecard,
  } = useMemo(() => runCampaign(config, actions), [config, actions]);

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
    () => s3Out ?? evaluateStage3PopPkLab(asset, s3Spec, { stage1: s1Out, stage2: s2Out }),
    [s3Out, asset, s3Spec, s1Out, s2Out]
  );
  const liveS4 = useMemo(() => s4Out ?? evaluateStage4Crises(asset, s4Dec), [s4Out, asset, s4Dec]);
  const stage5Arms = useMemo(() => s5Out?.arms ?? simulateStage5DoseArms(asset, evidenceState),
    [s5Out, asset, evidenceState]);

  const stage2Shock = useMemo(() => getStage2ShockInfo(asset), [asset]);
  const stage4CmcCopy = useMemo(() => getStage4CmcCrisisCopy(asset), [asset]);
  const stage4ExtraCopy = useMemo(
    () => getStage4ExtraCrisisCopy(asset.physics.stage4ExtraCrisisId),
    [asset]
  );
  const stage6PillarCopy = useMemo(() => getStage6ModalityPillarCopy(asset), [asset]);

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
    const snap = exportCampaignRun(config, actions);
    const blob = new Blob([JSON.stringify(snap, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `PMX_WarRoom_Replay_${asset.physics.codeName}_${seed}.json`;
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
    { id: 'SETUP', label: '0. 资产建档', done: step !== 'SETUP' },
    { id: 'STAGE_1', label: '1. FIH 转化', done: !!s1Out },
    { id: 'STAGE_2', label: '2. SAD/MAD 冲击', done: !!s2Out },
    { id: 'STAGE_3', label: '3. PopPK 协变量工坊', done: !!s3Out },
    { id: 'STAGE_4', label: '4. 跨部门三联危机', done: !!s4Out },
    { id: 'STAGE_5', label: '5. 虚拟 Ph2b & PTRS', done: !!s5Out },
    { id: 'STAGE_6', label: '6. 六大临药支柱', done: !!s6Out },
    { id: 'STAGE_7', label: '7. FDA 48h IR 博弈', done: !!s7Out },
    { id: 'STAGE_8', label: '8. 终审与 USPI 揭晓', done: !!finalScorecard },
  ];

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[#dadce0] bg-[#f0f4f9] p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-[11px] font-medium text-[#1967d2] ring-1 ring-[#dadce0]">
              <Gamepad2 className="h-3.5 w-3.5" />
              Campaign War Room · 9 大原型 × 8 阶段 · 教学规则模拟
            </div>
            <h1 className="mt-2.5 font-display text-xl font-semibold tracking-tight text-[#1f1f1f] sm:text-2xl">
              {asset.physics.codeName} · {asset.physics.modalityLabel} ({asset.physics.taLabel})
            </h1>
            <p className="mt-1 text-xs text-[#5f6368]">
              {asset.physics.competitorBenchmark} · 随机种子{' '}
              <span className="font-mono font-semibold text-[#1967d2]">#{seed}</span> · 难度：
              <span className="font-semibold text-[#1f1f1f]">
                {difficulty === 'PRINCIPAL_HARDCORE' ? 'VP/Principal 硬核模式' : '标准实战模式'}
              </span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={rollNewSeed}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#1a73e8] px-4 py-2 text-xs font-medium text-white shadow-sm transition hover:bg-[#1557b0]"
            >
              <Dices className="h-3.5 w-3.5" />
              随机新分子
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
                  已复制开局链接
                </>
              ) : (
                <>
                  <Link2 className="h-3.5 w-3.5" />
                  复制开局链接
                </>
              )}
            </button>
            {step !== 'SETUP' && (
              <button
                onClick={resetProgress}
                className="inline-flex items-center gap-1 rounded-full border border-[#dadce0] bg-white px-4 py-2 text-xs font-medium text-[#444746] transition hover:bg-[#f8f9fa]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                重新建档
              </button>
            )}
          </div>
        </div>

        {manualShareUrl && (
          <label className="mt-3 block text-xs">
            浏览器未允许自动复制，请手动复制开局链接。
            <input readOnly onFocus={(e) => e.target.select()} value={manualShareUrl} className="block w-full rounded border p-2" />
          </label>
        )}
        {step === 'SETUP' ? (
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-[#dadce0] pt-3 text-sm">
            <p>初次体验可沿用当前设置，或在下方更换分子和起始阶段。</p>
            <button className="min-h-10 font-semibold text-[#0b57d0] hover:underline"
              onClick={() => document.getElementById('campaign-start')?.focus()}>
              跳到开局确认 ↓
            </button>
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
            <HudStat icon={Clock} label="累计研发耗时" value={`${hud.months} 月`} tone="sky" />
            <HudStat icon={DollarSign} label="累计临药/临床经费" value={`$${hud.budget}M`} tone="amber" />
            <HudStat icon={ShieldCheck} label="FDA 监管信任度" value={`${hud.regTrust}/100`} tone={hud.regTrust >= 70 ? 'emerald' : hud.regTrust >= 50 ? 'amber' : 'rose'} />
            <HudStat icon={Users} label="跨部门协作信任" value={`${hud.opsTrust}/100`} tone={hud.opsTrust >= 70 ? 'emerald' : 'amber'} />
            <HudStat icon={FlaskConical} label="PopPK 模型可信度" value={`${hud.modelCred}/100`} tone={hud.modelCred >= 70 ? 'emerald' : hud.modelCred >= 50 ? 'amber' : 'rose'} />
          </div>
        )}

        {/* Cross-Stage Compounding Evidence Strip */}
        {step !== 'SETUP' && (
          <div className="mt-3 flex flex-wrap items-center gap-2 rounded-2xl border border-[#dadce0] bg-white px-3.5 py-2.5 text-[11px] text-[#444746]">
            <span className="font-semibold text-[#1967d2]">实时因果证据链：</span>
            <span className="rounded-full bg-[#f0f4f9] px-2.5 py-0.5 font-mono text-[#1f1f1f]">
              模拟可信度等级 {evidenceState.middCredibilityTier}
            </span>
            <span className="rounded-full bg-[#f0f4f9] px-2.5 py-0.5 font-mono text-[#1f1f1f]">
              暴露偏倚：{evidenceState.signedExposureBiasPct > 0 ? '+' : ''}
              {evidenceState.signedExposureBiasPct}%
            </span>
            <span className="rounded-full bg-[#f0f4f9] px-2.5 py-0.5 font-mono text-[#1f1f1f]">
              综合不确定度 ω：{evidenceState.effectiveUncertaintyOmegaPct}%
            </span>
            <span className="rounded-full bg-[#f0f4f9] px-2.5 py-0.5 font-mono text-[#1f1f1f]">
              Backfill：{evidenceState.backfillEvidenceStrength}
            </span>
            {evidenceState.activeDeficiencies.length > 0 && (
              <span className="rounded-full bg-[#fce8e6] px-2.5 py-0.5 font-semibold text-[#c5221f]">
                携带上游隐患：{evidenceState.activeDeficiencies.length} 项
              </span>
            )}
          </div>
        )}

        <p className="mt-3 text-xs leading-relaxed text-slate-600">
          本局从 Stage {start.first} 开始。面板含开局前已耗用的 {start.months} 月和 ${start.budget}M，
          效率分仅比较剩余阶段（基准 {start.remainingMonths} 月、${start.remainingBudget}M）。
          {start.first > 1 && '跳过的阶段没有已完成的评审记录，也不计奖励。'}
          {start.first === 5 && '未提供 Stage 3 模型依据，本局不授予高可信度或模型强辩资格。'}
          {start.first === 5 && portfolioMode && '组合事件仅在 Stage 4 生效，本局不计组合结果。'}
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
            <summary className="cursor-pointer font-semibold">重做已锁定的阶段</summary>
            <p className="my-2">选择后会解除该阶段的锁定，清除后续选择和得分。已完成的战绩会保留。</p>
            <div className="flex flex-wrap gap-2">
              {actions.map((action) => (
                <button key={action.stage} type="button" onClick={() => redo(action)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 hover:bg-slate-50">
                  重做 Stage {action.stage}
                </button>
              ))}
            </div>
          </details>
        )}
      </div>

      {/* =================================================================== */}
      {/* STEP 0: 9-ARCHETYPE PORTFOLIO SETUP                                 */}
      {/* =================================================================== */}
      {step === 'SETUP' && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  选择开发原型和难度
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  数据由原型参数与随机种子生成。剂量选项、模型指标、监管反馈、预算和评分均服务于教学推演，不用于实际用药或研究设计。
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
                  {portfolioMode ? '🏢 双管线组合博弈：已开启' : '🏢 开启双管线组合模式'}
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
                      {d === 'STANDARD' ? '标准实战' : 'Principal 硬核'}
                    </button>
                  ))}
                </div>
                <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                  <Upload className="h-3.5 w-3.5 text-pharma-700" />
                  导入历史战报 JSON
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
                {importErrorZh}
              </div>
            )}

            {importedReplay && (
              <div className="mt-3 rounded-xl border border-emerald-300 bg-emerald-50/70 p-4 text-xs text-emerald-950 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <strong>
                    📂 已载入历史战报快照：{importedReplay.codeName} (#{importedReplay.seed}) · 评级 {importedReplay.letterGrade} ({importedReplay.overallScore}/100) · {importedReplay.verdictTitleZh}
                  </strong>
                  <button
                    type="button"
                    onClick={() => setImportedReplay(null)}
                    className="rounded bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700 ring-1 ring-slate-200"
                  >
                    关闭回放
                  </button>
                </div>
                <div className="font-mono text-[11px]">
                  假设获批后的模拟峰值销售 ${importedReplay.peakSalesEstimateB}B/yr · 总耗时 {importedReplay.totalMonths} 月 · 经费 ${importedReplay.totalBudgetM}M · PMR {importedReplay.pmrCount} 项
                </div>
                {importedReplay.schemaVersion === 'WAR_ROOM_V4' ? (
                  <p>V4 历史快照仅供查看，缺少有序动作，无法重演。导入不会新增战绩。</p>
                ) : (
                  <div className="space-y-1">
                    <p>引擎 {importedReplay.engineVersion} 已按顺序重演 {importedReplay.actions.length} 个阶段，结果一致。导入不会新增战绩。</p>
                    <p>{importedReplay.difficulty} · {importedReplay.startStage} · {importedReplay.portfolioMode ? '组合模式' : '单管线'}</p>
                    <ReplaySteps key={importedReplay.exportedAt} replay={importedReplay} />
                  </div>
                )}
                <details>
                  <summary className="cursor-pointer">查看事件轨迹</summary>
                  {importedReplay.causalChainTrace.map((event, i) => (
                    <p key={i}>{event.stage} · {event.eventZh} · {event.downstreamImpactZh}</p>
                  ))}
                </details>
                {importedReplay.uspiAuditSummaryZh && (
                  <div className="text-[11px]">{importedReplay.uspiAuditSummaryZh}</div>
                )}
                <pre className="max-h-40 overflow-y-auto whitespace-pre-wrap rounded-lg bg-slate-950 p-2.5 font-mono text-[11px] text-slate-200">
                  {importedReplay.uspiLabelSnippetEn}
                </pre>
              </div>
            )}

            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {ARCHETYPE_CATALOG.map((item) => {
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

          <div className="grid gap-5 lg:grid-cols-12">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-7">
              <h2 className="text-sm font-bold text-slate-900">第二步：选择模拟切入阶段</h2>
              <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
                {[
                  {
                    id: 'STAGE_1_FIH' as CampaignStartStage,
                    title: '全 8 阶段完整战役',
                    desc: 'Pre-IND/FIH → SAD/MAD → 3 队列 PopPK 工坊 → 跨部门三联危机 → Ph2b → 6 支柱 → 48h FDA IR → 终审！',
                  },
                  {
                    id: 'STAGE_3_POPPK_LAB' as CampaignStartStage,
                    title: '空降 Stage 3 PopPK 工坊',
                    desc: '直面 180 观测点 + 双隐藏协变量偏移 + 模拟残差诊断，紧接 CMC/ClinOps 危机与 FDA 申报！',
                  },
                  {
                    id: 'STAGE_5_OPTIMUS_FILING' as CampaignStartStage,
                    title: '空降 Stage 5 注册冲刺',
                    desc: '直击 4 方案 PTRS 剂量优化 → 6 大临药支柱 → 48h FDA IR 标审谈判 → USPI 揭晓！',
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
                  开局确认 · Stage {start.first} · {difficulty === 'STANDARD' ? '标准实战' : 'Principal 硬核'}
                </div>
                <div>
                  <strong>候选代号：</strong>
                  <span className="font-mono font-bold text-slate-900">{asset.physics.codeName}</span> ({asset.physics.modalityLabel})
                </div>
                <div>
                  <strong>异速预测人 CL：</strong>
                  {asset.allometricPrediction.predictedHumanCl_Lhr} L/hr (斜率 b={asset.allometricPrediction.exponent}, R²={asset.allometricPrediction.rSquared})
                </div>
                <div>
                  <strong>制剂/给药：</strong>
                  {asset.cmcProfile.bcsOrModalityClass}
                </div>
                <div className="text-amber-800 font-semibold">
                  种子 #{seed} 决定两个队列的隐藏因素与部门事件。
                </div>
              </div>
              <button
                id="campaign-start"
                onClick={startCampaign}
                className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-pharma-700 px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-pharma-800"
              >
                <Play className="h-4 w-4" />
                {start.first === 1 ? '启动 8 阶段模拟' : `从 Stage ${start.first} 开始模拟`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* STAGE 1: PRE-IND / FIH TRANSLATION                                  */}
      {/* =================================================================== */}
      {step === 'STAGE_1' && (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-slate-900">
                  1A. 模拟多物种 PK 与基于表中数据的对数线性回归
                </h2>
                <span className="rounded-full bg-sky-50 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-sky-700">
                  Pred CL = {asset.allometricPrediction.predictedHumanCl_Lhr} L/hr (R²={asset.allometricPrediction.rSquared})
                </span>
              </div>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-[11px] text-slate-500">
                    <tr>
                      <th className="px-2 py-1.5">物种</th>
                      <th className="px-2 py-1.5">BW (kg)</th>
                      <th className="px-2 py-1.5">CL (L/hr)</th>
                      <th className="px-2 py-1.5">Vss (L)</th>
                      <th className="px-2 py-1.5">t1/2 (h)</th>
                      <th className="px-2 py-1.5">F%</th>
                      <th className="px-2 py-1.5">fu</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono">
                    {asset.preclinicalPk.map((r) => (
                      <tr key={r.species}>
                        <td className="px-2 py-1.5 font-sans font-semibold text-slate-800">{r.species}</td>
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
                    <Scatter name="物种 CL vs BW" data={asset.allometricPrediction.plotPoints} fill="#0284c7" />
                  </ScatterChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-sm font-bold text-slate-900">
                1B. 模拟 TK 表（暴露由模拟 PK 与设定倍率计算，分级预设）
              </h2>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-[11px] text-slate-500">
                    <tr>
                      <th className="px-2 py-1.5">物种</th>
                      <th className="px-2 py-1.5">mg/kg</th>
                      <th className="px-2 py-1.5">AUC</th>
                      <th className="px-2 py-1.5">游离 AUCu</th>
                      <th className="px-2 py-1.5">分级</th>
                      <th className="px-2 py-1.5">关键发现</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {asset.glpToxTable.map((row, idx) => (
                      <tr key={idx}>
                        <td className="px-2 py-1.5 font-semibold text-slate-800">{row.species}</td>
                        <td className="px-2 py-1.5 font-mono">{row.dose_mgKg}</td>
                        <td className="px-2 py-1.5 font-mono">{row.auc0to24_ugHrMl}</td>
                        <td className="px-2 py-1.5 font-mono">{row.unboundAuc_ugHrMl}</td>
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
            <h2 className="text-sm font-bold text-slate-900">1C. IND / FIH 临床药理决策台</h2>
            <p className="text-xs leading-relaxed text-slate-600">
              候选数值来自本局隐藏目标值、固定倍率和下限。表中 PK 与 TK 数据仅提供情景背景，未用于反推这些候选值。
            </p>
            <DecisionGroup
              disabled={!!s1Out}
              title={`FIH 情景选项（MABEL=${asset.physics.mabel_mg} | NOAEL=${asset.physics.noaelMrsd_mg} | HNSTD=${asset.physics.hnstdOrStd10_mg} ${asset.physics.doseUnit}）`}
              shuffleKey={seed + 101}
              value={s1Dec.startingDoseStrategy}
              onChange={(v) => update(1, { decision: { ...s1Dec, startingDoseStrategy: v as Stage1Decisions['startingDoseStrategy'] } })}
              options={[
                { id: 'MABEL_CONSERVATIVE', label: `人源体外 MABEL 起始 (${asset.physics.mabel_mg} ${asset.physics.doseUnit})`, desc: '模拟 MABEL 取向的选项，未进行体外推算。' },
                { id: 'ALLOMETRIC_BALANCED', label: `多物种异速缩放 + NOAEL 暴露锚定 (${asset.physics.noaelMrsd_mg} ${asset.physics.doseUnit})`, desc: '模拟 NOAEL 取向的选项，未从表中计算安全系数。' },
                { id: 'AGGRESSIVE_HNSTD', label: `ICH S9 肿瘤 HNSTD/STD10 贴顶起步 (${asset.physics.hnstdOrStd10_mg} ${asset.physics.doseUnit})`, desc: '模拟 HNSTD/STD10 取向的选项，具体数值由关卡预设。' },
              ]}
            />
            <DecisionGroup
              disabled={!!s1Out}
              title="剂量递增设计"
              shuffleKey={seed + 102}
              value={s1Dec.escalationDesign}
              onChange={(v) => update(1, { decision: { ...s1Dec, escalationDesign: v as Stage1Decisions['escalationDesign'] } })}
              options={[
                { id: 'ATD_TO_BOIN', label: '加速滴定（ATD）→ BOIN 贝叶斯递增', desc: '早期单人快速爬坡，触发 2 级毒性后转入贝叶斯最优区间（BOIN）控靶。' },
                { id: 'STEP_UP_PRIMING', label: 'Cycle 1 阶梯脱敏递增 (Step-Up Priming)', desc: '在周期 1 引入 1–2 次低剂量诱导预激后再跃升至目标维持剂量。' },
                { id: 'TRADITIONAL_3_PLUS_3', label: '经典 3+3 规则递增', desc: '行业传统标准、无需实时统计模型更新、中心研究者最熟悉。' },
              ]}
            />
            <DecisionGroup
              disabled={!!s1Out}
              title="Phase 1 PK 采样策略"
              shuffleKey={seed + 103}
              value={s1Dec.samplingStrategy}
              onChange={(v) => update(1, { decision: { ...s1Dec, samplingStrategy: v as Stage1Decisions['samplingStrategy'] } })}
              options={[
                { id: 'D_OPTIMAL_BALANCED', label: 'D-Optimal 混合采样（密集子队列 + 稀疏扩展）', desc: '仅在首剂与稳态采集 6 个关键信息点，平衡参数可识别度与站点负荷。' },
                { id: 'STRICT_INTENSIVE', label: '全员 12 点严格密集采样', desc: '完整刻画每位受试者吸收与消除相，便于非房室分析（NCA）直接出值。' },
                { id: 'SPARSE_MINIMAL', label: '极简 3 点稀疏采样（谷+峰+随机）', desc: '最大限度减轻患者采血负担与 CRO 生物分析费用，加快入组速度。' },
              ]}
            />
            <button
              disabled={!!s1Out}
              onClick={() => lock(1)}
              className="w-full rounded-xl bg-pharma-700 py-2.5 text-xs font-bold text-white hover:bg-pharma-800"
            >
              运行 IND 审评与 Phase 1 队列模拟
            </button>
            {s1Out && (
              <div className={`rounded-xl border p-3.5 text-xs ${s1Out.verdictTone === 'rose' ? 'border-rose-300 bg-rose-50 text-rose-900' : s1Out.verdictTone === 'emerald' ? 'border-emerald-300 bg-emerald-50 text-emerald-900' : 'border-amber-300 bg-amber-50 text-amber-900'}`}>
                <p className="leading-relaxed">{s1Out.summaryZh}</p>
                <button
                  onClick={() => setStep('STAGE_2')}
                  className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 py-2 text-xs font-bold text-white hover:bg-slate-800"
                >
                  进入 Stage 2：SAD/MAD 非线性诊断 & 早研突发事件 <ArrowRight className="h-3.5 w-3.5" />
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
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-6 space-y-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                2A. SAD / MAD 幂模型生成示例（AUC = α·Dose^β）
              </h2>
              <p className="mt-1 rounded-lg bg-sky-50 p-2.5 text-xs text-sky-900">
                {asset.sadMadData.interpretationZh}
              </p>
            </div>
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={asset.sadMadData.points} margin={{ top: 10, right: 16, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="doseLabel" fontSize={10} />
                  <YAxis fontSize={10} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="aucObserved" name="模拟 AUC（相对标尺）" fill="#0284c7" barSize={28} radius={[4, 4, 0, 0]} />
                  <Line type="monotone" dataKey="aucLinearExpected" name="理想线性预期 AUC" stroke="#94a3b8" strokeDasharray="4 4" strokeWidth={2} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-2xl border border-amber-200 bg-white p-5 shadow-sm lg:col-span-6 space-y-4">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold text-rose-700 ring-1 ring-rose-200">
              <AlertTriangle className="h-3.5 w-3.5" />
              早研突发部门事件 · 来自 {stage2Shock.department}
            </div>
            <h2 className="text-sm font-bold text-slate-900">{stage2Shock.titleZh}</h2>
            <p className="rounded-xl bg-amber-50/80 p-3 text-xs leading-relaxed text-amber-950">
              {stage2Shock.alertZh}
            </p>
            <DecisionGroup
              title="1. 早研突发部门事件处置（选项顺序已随机打乱）"
              shuffleKey={seed + 201}
              value={s2Choice}
              onChange={(v) => update(2, { choice: v as CampaignDrafts[2]['choice'] })}
              options={stage2Shock.options}
            />
            <DecisionGroup
              title="2. Phase 1 Backfill 队列与转化 PD 生物标志物策略（FDA 2024 Project Optimus）"
              shuffleKey={seed + 202}
              value={s2Backfill}
              onChange={(v) => update(2, { backfill: v as Stage2BackfillChoice })}
              options={[
                {
                  id: 'BACKFILL_LOWER_DOSES_PD',
                  label: '在已通过安全门的低/中剂量同步开启 Backfill（n=10–12 + 配对靶点占有率/PD 活检）',
                  desc: '在剂量继续上爬同时充实低暴露区 ORR 与 PD 曲线，需额外 1.5 月与 $1.4M。',
                },
                {
                  id: 'NO_BACKFILL_FAST_MTD',
                  label: '暂不开启低剂量 Backfill，集中全中心资源最快速度爬坡锁定 MTD 进入扩展期',
                  desc: '避免低剂量患者竞争入组拖慢爬坡进度，把样本量全部留到 II 期单臂扩展队列。',
                },
                {
                  id: 'OVER_SIZED_EXPANSION',
                  label: '按研究者偏好在 3 个剂量各非随机扩招 n=30 例大型 Phase 1 队列收集大样本数据',
                  desc: '无需随机化流程即可积累 90 例数据，耗时约 5 个月、投入约 $4.5M。',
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
              提交 Stage 2 双项决策并进入 Stage 3：3 队列 PopPK 协变量工坊 <ArrowRight className="h-4 w-4" />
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
              <strong>Stage 2 回执：</strong> {s2Out.summaryZh}
            </div>
          )}

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-700">
                  <FlaskConical className="h-4 w-4" />
                  Stage 3 · PopPK 规则模拟（{liveS3.observationCount} 条虚拟观测）
                </div>
                <p className="mt-0.5 text-xs text-slate-600">
                  对照元数据，识别 B、C 的预设因素。ΔOFV 代理值须 ≤ {STAGE3_RULES.deltaOfv} 才满足本关数值条件。此处未运行 NONMEM，不能据此推断统计显著性。
                </p>
              </div>
              <div className="flex flex-wrap gap-2 font-mono text-xs">
                <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-bold">
                  ΔOFV 代理值 <span className={liveS3.ofvRuleMet ? 'text-emerald-700' : 'text-rose-700'}>{liveS3.deltaOfv}（{liveS3.ofvRuleMet ? '达到' : '未达'}阈值）</span>
                </span>
                <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-bold">
                  模拟 ω_CL <span className="text-indigo-700">{liveS3.omegaClPct}%</span>
                </span>
                <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-bold">
                  B/C 标准化残差均值{' '}
                  <span className={Math.abs(liveS3.cohortBMeanCwres) < 0.45 && Math.abs(liveS3.cohortCMeanCwres) < 0.45 ? 'text-emerald-700' : 'text-rose-700'}>
                    {liveS3.cohortBMeanCwres} / {liveS3.cohortCMeanCwres}
                  </span>
                </span>
              </div>
            </div>

            <div className="grid gap-5 lg:grid-cols-12">
              {/* Left: Forensic Clues Table + 6 Covariate Toggles */}
              <div className="space-y-4 lg:col-span-5">
                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full text-left text-[11px]">
                    <thead className="bg-slate-100 text-slate-600">
                      <tr>
                        <th className="px-2 py-1.5">法医比对维度</th>
                        <th className="px-2 py-1.5">Cohort A</th>
                        <th className="px-2 py-1.5">Cohort B</th>
                        <th className="px-2 py-1.5">Cohort C</th>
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
                    {s3Locked ? '已锁定 PopPK 模型结构' : '勾选纳入 PopPK 模型的协变量'}
                  </div>
                  {(
                    [
                      { key: 'includeWtAllometry', label: '体重异速缩放 (WT/70)^0.75 on CL' },
                      { key: 'includeFormulationF1', label: '剂型/工艺批相对生物利用度 (FORM on F1)' },
                      { key: 'includeFoodF1', label: '进餐状态食物效应 (FOOD on F1/Ka)' },
                      { key: 'includeMetabolicOrAdaCl', label: '代谢抑制 / UGT1A1 PGx / 高滴度 ADA on CL' },
                      { key: 'includeRenalOrWeightCl', label: '肾功能 (eGFR/ARC) / 极端低体重 on CL' },
                      { key: 'includeCroAssayOffset', label: '区域 CRO 生物分析跨实验室校准偏倚修正' },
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
                      <span>BLQ 教学情景</span>
                      <span className={`font-mono ${liveS3.m3Required ? 'text-amber-700' : 'text-slate-500'}`}>
                        全时段 BLQ {liveS3.blqCount}/{liveS3.observationCount}（约 {liveS3.blqFractionPct}%）
                      </span>
                    </div>
                    <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                      {(
                        [
                          { id: 'FOCE_I_M1_DROP' as PopPkEstimationMethod, label: 'M1 规则模拟' },
                          { id: 'SAEM_IMP_M3_BLQ' as PopPkEstimationMethod, label: 'M3 规则模拟' },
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
                    按所有队列和时点的 BLQ 标记计数。原始比例
                    {liveS3.m3Required
                      ? ` ≥ ${STAGE3_RULES.blqPct}%，本关要求选择 M3。`
                      : ` < ${STAGE3_RULES.blqPct}%，两种选择均无 M3 加分。`}
                  </p>
                  <details>
                    <summary className="cursor-pointer font-semibold">这些数字如何产生？</summary>
                    <p>两种情景都保留所有记录。高 BLQ 时，M1 将末次预测值上调 8.4%，M3 从目标函数代理值扣减 11.4。此处没有执行真实删失估计。</p>
                    <p>残差为观测减预测后除以 max(0.28 × 预测值, 1)。目标函数汇总残差平方与对数方差项，每个冗余参数加 3.8。ΔOFV 为当前值减基线值。</p>
                    <p>ω、κ 与收缩率按选项、冗余参数数目及前序情景模拟。覆盖率按每条预测的模拟区间计数，图中曲线围绕各时点的中位预测绘制。</p>
                  </details>
                </div>
                <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-slate-900 p-3 text-white sm:grid-cols-4">
                  <div>
                    <div className="text-[10px] text-slate-400">模拟条件数 κ</div>
                    <div className={`font-mono text-xs font-bold ${liveS3.conditionNumber > 1000 ? 'text-rose-400' : liveS3.conditionNumber > 400 ? 'text-amber-300' : 'text-emerald-400'}`}>
                      {liveS3.conditionNumber}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400">模拟 η / ε 收缩率</div>
                    <div className={`font-mono text-xs font-bold ${liveS3.clEtaShrinkagePct > 25 ? 'text-amber-300' : 'text-sky-300'}`}>
                      {liveS3.clEtaShrinkagePct}% / {liveS3.epsShrinkagePct}%
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400">标准化残差均值 / SD</div>
                    <div className={`font-mono text-xs font-bold ${Math.abs(liveS3.residualMean) < 0.3 ? 'text-emerald-400' : 'text-amber-300'}`}>
                      {liveS3.residualMean} / {liveS3.residualSd}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400">模拟 90% 区间覆盖</div>
                    <div className={`font-mono text-xs font-bold ${liveS3.coveragePct >= 80 ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {liveS3.inside90Count}/{liveS3.observationCount}（{liveS3.coveragePct}%）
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
                    <strong>模型锁定评审回执</strong> {liveS3.summaryZh}
                  </div>
                ) : (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-[11px] leading-relaxed text-slate-600">
                    本关分别检查预设因素、ΔOFV、冗余参数和 BLQ 规则。即使识别出全部因素，数值改善也可能不足。锁定后显示综合判定。
                  </div>
                )}
              </div>

              {/* Right: Live CWRES (3 Cohorts) + VPC Percentile Ribbon Chart */}
              <div className="space-y-4 lg:col-span-7">
                <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                  <div className="mb-1 text-xs font-semibold text-slate-700">
                    图 1 · 标准化残差随时间变化（蓝=A，红=B，紫=C）
                  </div>
                  <div className="h-52 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <ScatterChart margin={{ top: 8, right: 16, bottom: 8, left: 4 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis type="number" dataKey="time_hr" name="Time" unit="h" fontSize={10} />
                        <YAxis type="number" dataKey="cwresUpdated" name="标准化残差" domain={[-4, 5]} fontSize={10} />
                        <ZAxis range={[20, 20]} />
                        <Tooltip cursor={{ strokeDasharray: '3 3' }} />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                        <ReferenceLine y={0} stroke="#0f172a" strokeWidth={1.5} />
                        <ReferenceLine y={2} stroke="#94a3b8" strokeDasharray="4 4" />
                        <ReferenceLine y={-2} stroke="#94a3b8" strokeDasharray="4 4" />
                        <Scatter name="Cohort A" data={cohortAScatter} fill="#0284c7" fillOpacity={0.55} />
                        <Scatter name="Cohort B" data={cohortBScatter} fill="#e11d48" fillOpacity={0.75} />
                        <Scatter name="Cohort C" data={cohortCScatter} fill="#7c3aed" fillOpacity={0.75} />
                      </ScatterChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                  <div className="mb-1 text-xs font-semibold text-slate-700">
                    图 2 · 虚拟观测中位数、预测中位数与模拟 90% 区间上下界（相对标尺）
                  </div>
                  <div className="h-52 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart data={liveS3.vpcBins} margin={{ top: 8, right: 16, bottom: 8, left: 4 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="time_hr" unit="h" fontSize={10} />
                        <YAxis fontSize={10} />
                        <Tooltip />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                        <Line type="monotone" dataKey="predP95" name="模型 95th 预测上界" stroke="#93c5fd" strokeWidth={1.5} />
                        <Line type="monotone" dataKey="predP50" name="模型 50th 中位预测" stroke="#0284c7" strokeDasharray="4 3" strokeWidth={2} />
                        <Line type="monotone" dataKey="obsP50" name="虚拟观测中位数" stroke="#0f172a" strokeWidth={2.6} />
                        <Line type="monotone" dataKey="predP05" name="模型 5th 预测下界" stroke="#93c5fd" strokeWidth={1.5} />
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>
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
                  🔒 锁定 PopPK 模型并查看本关评审
                </button>
              ) : (
                <button
                  onClick={() => setStep('STAGE_4')}
                  className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-6 py-3 text-xs font-bold text-white hover:bg-slate-800"
                >
                  进入 Stage 4：跨部门三联突发危机 <ArrowRight className="h-4 w-4" />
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
                  <strong>仿真结果（偏倚 {liveS4.residualExposureBiasPct}%）：</strong> {liveS4.crisisBSummaryZh}
                </div>
              )}
            </div>

            {/* ClinOps Sampling Tolerance */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
              <div className="text-xs font-bold text-indigo-700">
                危机 C：ClinOps 要求放宽采血窗 ±30 min 并砍半采血点！
              </div>
              <p className="rounded-lg bg-indigo-50 p-2.5 text-[11px] leading-relaxed text-indigo-950">
                站点频发 ±5 min 方案偏离，ClinOps 要求放宽至 ±30 min、10 点砍至 5 点，并提议“由护士统一按计划时间（Nominal Time）入表以减少数据质疑（Query）”。
              </p>
              <DecisionGroup
                disabled={s4Locked}
                title="ClinOps 采血窗博弈"
                shuffleKey={seed + 402}
                value={s4Dec.clinOpsChoice}
                onChange={(v) => update(4, { decision: { ...s4Dec, clinOpsChoice: v as ClinOpsToleranceChoice } })}
                options={[
                  { id: 'D_OPTIMAL_ACTUAL_TIME', label: '同意精简至 D-Optimal 5 点并放宽至 ±30 min，但 eCRF 强校验精确实际时间', desc: '放宽方案偏离判定窗，但要求精确到分钟记录给药与采血真实时间戳。' },
                  { id: 'ALLOW_NOMINAL_TIME', label: '同意放宽至 ±30 min 与 5 点采血，并允许按计划时间（Nominal Time）入表', desc: '最大化压缩 DM 数据清理成本、将站点采血 Query 降至零，加速月度锁库。' },
                  { id: 'REFUSE_KEEP_STRICT', label: '维持原 ±5 min 严格采血窗与 10 点密集方案不妥协', desc: '确保全部患者时间轴高度一致，便于直接进行非房室分析（NCA）均值绘图。' },
                ]}
              />
              {s4Locked && (
                <div className="rounded-lg bg-slate-100 p-2.5 text-[11px] text-slate-800">
                  <strong>规则模拟</strong> · Cmax 偏倚 <strong>{liveS4.cmaxBiasPct}%</strong> | CL η-Shrinkage{' '}
                  <strong className={liveS4.etaShrinkagePct > 25 ? 'text-rose-700' : 'text-emerald-700'}>
                    {liveS4.etaShrinkagePct}%
                  </strong>{' '}
                  · {liveS4.crisisCSummaryZh}
                </div>
              )}
            </div>

            {/* Crisis D: Archetype-Specific Third Escalation */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
              <div className="text-xs font-bold text-rose-700">{stage4ExtraCopy.titleZh}</div>
              <p className="rounded-lg bg-rose-50 p-2.5 text-[11px] leading-relaxed text-rose-950">
                {stage4ExtraCopy.descZh}
              </p>
              <DecisionGroup
                disabled={s4Locked}
                title="专项跨部门定策"
                shuffleKey={seed + 403}
                value={s4Dec.extraChoice}
                onChange={(v) => update(4, { decision: { ...s4Dec, extraChoice: v as ExtraCrisisChoice } })}
                options={[
                  { id: 'STRATEGIC_QUANT', label: stage4ExtraCopy.optBest, desc: '投入定向定量验证与机制拆分，争取在方案层面一劳永逸闭环。' },
                  { id: 'COMPROMISE_PASSIVE', label: stage4ExtraCopy.optMid, desc: '采纳跨部门折中方案，分阶段补足证据以平衡短期时间表。' },
                  { id: 'IGNORE_PUSH_THROUGH', label: stage4ExtraCopy.optBad, desc: '优先锁定当前临床进度与商业宣称，不额外触发方案修订。' },
                ]}
              />
              {s4Locked && (
                <div className="rounded-lg bg-slate-100 p-2.5 text-[11px] text-slate-800">
                  {liveS4.extraCrisisSummaryZh}
                </div>
              )}
            </div>
          </div>

          {portfolioMode && (
            <div className="rounded-2xl border border-amber-300 bg-amber-50/60 p-5 shadow-sm space-y-3">
              <div className="text-xs font-bold text-amber-900">
                🏢 VP 双管线组合资源争夺事件（Portfolio Contention）：兄弟 Phase 2 管线 PMX-SISTER 同时爆发中心实验室与生物分析拥堵！
              </div>
              <DecisionGroup
                disabled={s4Locked}
                title="如何统筹本管线与兄弟管线的 CRO / 生物分析产能？"
                shuffleKey={seed + 455}
                value={portfolioChoice ?? ''}
                onChange={(v) => update(4, { portfolio: v as PortfolioAllocationChoice })}
                options={[
                  {
                    id: 'QUANT_MIDD_SHARE',
                    label: '双管线同步切入 D-Optimal 稀疏交错采样 + PopPK 借力，削减 40% 血样通量实现双管线零延误双赢',
                    desc: '用定量药理设计直接解放共享实验室瓶颈，同步守护组合两项核心 PDUFA 里程碑。',
                  },
                  {
                    id: 'HOARD_FOR_LEAD',
                    label: '行使优先权将全部生物分析与 ClinOps 团队集中至本管线，允许兄弟管线延误 9 个月',
                    desc: '确保当前主资产单线全速冲刺，承担公司整体研发组合估值与跨部门声誉代价。',
                  },
                  {
                    id: 'SPLIT_EVENLY_DELAY_BOTH',
                    label: '按原密集方案将有限实验室产能 50/50 均分，双管线各顺延 4 个月排队交付',
                    desc: '避免部门政治摩擦，但牺牲两条管线的上市先发窗口与额外 $2M 维持开销。',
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
                🔒 锁定三联危机{portfolioMode ? ' + 双管线组合' : ''}决策并运行蒙特卡洛/暴露仿真
              </button>
            ) : (
              <button
                onClick={() => setStep('STAGE_5')}
                className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-6 py-3 text-xs font-bold text-white hover:bg-slate-800"
              >
                进入 Stage 5：虚拟 Phase 2b 剂量优化与 PTRS <ArrowRight className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* STAGE 5: VIRTUAL PHASE 2B 4-REGIMEN OPTIMUS & PTRS SIMULATOR        */}
      {/* =================================================================== */}
      {step === 'STAGE_5' && (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900">
                5A. 虚拟 Phase 2b 四方案比较与 III 期教学推演
              </h2>
              <span className="text-[11px] text-slate-500">
                前序叠加有符号暴露偏倚 {evidenceState.signedExposureBiasPct > 0 ? '+' : ''}
                {displayPct(evidenceState.signedExposureBiasPct)} · 综合 ω={displayPct(evidenceState.effectiveUncertaintyOmegaPct)} · Backfill={evidenceState.backfillEvidenceStrength}
              </span>
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={stage5Arms} margin={{ top: 10, right: 16, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="tier" fontSize={11} />
                  <YAxis unit="%" fontSize={11} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="efficacyPct" name="主疗效响应 (%)" fill="#0284c7" barSize={24} radius={[4, 4, 0, 0]} />
                  <Bar dataKey="grade3ToxPct" name="累积 3 级毒性 (%)" fill="#e11d48" barSize={24} radius={[4, 4, 0, 0]} />
                  <Line type="monotone" dataKey="ptrsPct" name="PTRS 模拟分数" stroke="#6366f1" strokeWidth={2.6} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
            <div className="space-y-1 rounded-xl border border-indigo-200 bg-indigo-50/60 p-3 text-xs leading-relaxed text-indigo-950">
              <strong>III 期规则模拟 · 两组 1∶1 分配</strong>
              <p>对照响应率为 {PHASE3_RULES.comparatorPct}%。从总 N={PHASE3_RULES.minTotalN} 到 {PHASE3_RULES.maxTotalN}，每次增加 {PHASE3_RULES.step} 人，取预测概率首次达到 {PHASE3_RULES.targetPct}% 的总人数。按未舍入的概率判定。</p>
              <details>
                <summary className="cursor-pointer font-semibold">查看假设与概率口径</summary>
                <p>疗效、毒性和退出率来自关卡设定。ITT 响应为模拟疗效乘以（1 − 0.35 × 退出比例）。PTRS 是规则积分，未参与样本量计算。</p>
                <p>Δ 为 ITT 与对照之差（百分点）。SE 为两组独立比例差的标准误，仅在计算方差时将 ITT 限制在 8% 至 95% 之间。</p>
                <p>固定效应把握度用 Φ(Δ/SE − 1.96)。预测概率用 Φ((Δ − 1.96 × SE) / √(SE² + σ² + 4²))，σ = max(2.5, (ω − 14) × 0.28)，Φ 为标准正态分布函数。</p>
                <p>两列均按总 N=400 计算。随着总 N 增加，SE 趋近于零，其他不确定性仍保留。结果仅用于本局规则演示。</p>
              </details>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[650px] text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] text-slate-500">
                  <tr>
                    <th className="px-2 py-1.5">候选方案</th>
                    <th className="px-2 py-1.5">模拟疗效</th>
                    <th className="px-2 py-1.5">Gr3 毒性</th>
                    <th className="px-2 py-1.5">PTRS 分</th>
                    <th className="px-2 py-1.5">ITT 响应</th>
                    <th className="px-2 py-1.5">把握度 (400)</th>
                    <th className="px-2 py-1.5">预测概率 (400)</th>
                    <th className="min-w-40 px-2 py-1.5">总 N 搜索结果</th>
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
            <h2 className="text-sm font-bold text-slate-900">5B. 锁定注册给药方案与 Project Optimus 架构</h2>
            <DecisionGroup
              title="选择推进至注册性 III 期的目标方案"
              value={s5Dec.selectedTier}
              onChange={(v) => update(5, { decision: { ...s5Dec, selectedTier: v as DoseTierV2 } })}
              options={stage5Arms.map((a) => ({
                id: a.tier,
                label: `[${a.tier}] ${a.doseLabel}`,
                desc: a.phase3PlanStatus === 'INVALID_INPUT'
                  ? '输入不足或无效'
                  : `模拟疗效 ${displayPct(a.efficacyPct)} | Gr3 毒 ${displayPct(a.grade3ToxPct)} | PTRS ${a.ptrsPct} 分 | 净效用 ${a.netUtility}`,
              }))}
            />
            <DecisionGroup
              title="EOP2 注册试验架构"
              shuffleKey={seed + 501}
              value={s5Dec.optimusDesign}
              onChange={(v) => update(5, { decision: { ...s5Dec, optimusDesign: v as Stage5Decisions['optimusDesign'] } })}
              options={[
                { id: 'RANDOMIZED_2_DOSE_SEAMLESS', label: '无缝随机双剂量 II/III 期（Seamless Phase 2/3）', desc: '先期随机 2 剂量评估纵向耐受与 ORR，期中定型后无缝并入确证性 III 期。' },
                { id: 'SINGLE_ARM_MTD', label: '单臂加速批准路径 + 承诺上市后剂量 PMR', desc: '以最高表面 ORR 最快速度递交 AA 抢占先发窗口，上市后再行低剂量验证。' },
                { id: 'STANDALONE_3_DOSE', label: '独立三剂量随机 II 期后再启动确证性 III 期', desc: '完整勾勒低/中/高三档剂量-反应全貌后再单独锁版 III 期方案。' },
              ]}
            />
            <button
              onClick={() => {
                lock(5);
                setStep('STAGE_6');
              }}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-pharma-700 py-3 text-xs font-bold text-white hover:bg-pharma-800"
            >
              锁定注册方案，进入 Stage 6：6 大临床药理申报支柱 <ArrowRight className="h-4 w-4" />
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
              <strong>Stage 5 回执</strong> {s5Out.summaryZh}
              <p className="mt-1">III 期样本量推演 · <Phase3Result plan={s5Out.selectedArm} /></p>
            </div>
          )}

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-slate-900">
                Stage 6：NDA / BLA 六大临床药理与全球同步申报支柱矩阵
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
                  { id: 'UNBOUND_RENAL_POPPK', label: 'PopPK 群体入组 + 游离暴露评估覆盖中重度肾损', desc: '在 III 期主动纳入中度肾损并测定游离浓度支撑全谱 Section 8.6 标签。' },
                  { id: 'EXCLUDE_MOD_SEVERE_RI', label: '排除中重度肾损，仅凭常规健康肾功能申报', desc: '保持 Phase 3 人群纯净、降低非药物相关肾脏 AE 噪音。' },
                ]}
              />
              <DecisionGroup
                title={stage6PillarCopy.hepaticTitleZh}
                shuffleKey={seed + 604}
                value={s6Dec.hepaticStrategy}
                onChange={(v) => update(6, { decision: { ...s6Dec, hepaticStrategy: v as Stage6Decisions['hepaticStrategy'] } })}
                options={[
                  { id: 'UNBOUND_HEPATIC_2026', label: '实测游离分数 fu 并按游离 AUC_u 定标商业片规格', desc: '针对 Child-Pugh B/C 低白蛋白血症直接测量游离暴露比决定调量。' },
                  { id: 'TOTAL_EXPOSURE_ONLY', label: '按总血浆暴露 Total AUC 几何均值比制定调量规则', desc: '沿用传统总浓度 LC-MS/MS 数据直接对比正常组与肝损组 AUC。' },
                ]}
              />
              <DecisionGroup
                title="5. 儿科外推（ICH E11A iPSP/PIP）"
                shuffleKey={seed + 605}
                value={s6Dec.pediatricStrategy}
                onChange={(v) => update(6, { decision: { ...s6Dec, pediatricStrategy: v as Stage6Decisions['pediatricStrategy'] } })}
                options={[
                  { id: 'ICH_E11A_ALLOMETRY_IPSP', label: 'EOP2 前置提交异速缩放体重分段 iPSP/PIP 计划', desc: '提前与 FDA/EMA 对齐暴露匹配外推，争取 6 个月儿科专利独占期。' },
                  { id: 'DEFER_PEDIATRIC_LATE', label: '申请推迟儿科开发（Deferral），聚焦成人首轮获批', desc: '集中全部临药与临床资源冲刺成人适应症上市，之后再启动儿科。' },
                ]}
              />
              <DecisionGroup
                title="6. 全球 MRCT/PGx（ICH E17）"
                shuffleKey={seed + 606}
                value={s6Dec.mrctStrategy}
                onChange={(v) => update(6, { decision: { ...s6Dec, mrctStrategy: v as Stage6Decisions['mrctStrategy'] } })}
                options={[
                  { id: 'ICH_E17_UNIFIED_PGX', label: '全球统一起始剂量 + 全员前瞻双位点 PGx 与统一支持治疗', desc: '以协变量拆分内在/外在种族因素，维持全球 III 期主终点池化一致。' },
                  { id: 'REGIONAL_SPLIT_DOSE', label: '为东亚/日本单设低一档起始剂量并独立桥接', desc: '优先满足亚洲研究者对低体重人群耐受性的担忧，分区管理剂量。' },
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
                递交 NDA / BLA，进入 Stage 7：48 小时 FDA IR 实战应答 <ArrowRight className="h-4 w-4" />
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
              NDA/BLA Day 180 紧急战报：FDA 根据你前 6 个阶段的真实表现动态签发了 3 封 48 小时 Information Request（IR）！
            </div>
          </div>

          <div className="space-y-4">
            {stage7Irs.map((ir) => (
              <div key={ir.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded bg-slate-900 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                    {ir.discipline}
                  </span>
                  <span className="font-mono text-[11px] font-semibold text-rose-700">48h Deadline</span>
                </div>
                <div className="font-mono text-xs font-bold text-slate-900">{ir.subjectEn}</div>
                <p className="text-xs leading-relaxed text-slate-600">{ir.bodyZh}</p>
                <DecisionGroup
                  title="选择你的 48 小时 FDA 官方书面回复策略"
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
                Stage 7B · 美国药品说明书（USPI）交互式红线挑错审校（含隐藏定量缺陷与洁净条款！）
              </div>
              <p className="mt-0.5 text-xs text-slate-600">
                FDA 标审前夕，医学写作团队递交了 3 条核心 USPI 草案条款（Section 2.1 / 7.1 / 8.6-8.7）。请核对本分子真实物理参数（<span className="font-mono">fm={asset.physics.fmMajorPathway} · fe={asset.physics.feRenal} · fu={asset.physics.humanFu}</span>），逐条裁定<strong>直接核准</strong>还是<strong>标红修正定量错误</strong>！
              </p>
            </div>
            <div className="grid gap-3 lg:grid-cols-3">
              {uspiClauses.map((clause) => (
                <div key={clause.id} className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-3.5 space-y-3">
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-bold text-indigo-800">{clause.sectionLabel}</div>
                    <p className="rounded-lg bg-slate-50 p-2.5 font-mono text-[11px] leading-relaxed text-slate-800">
                      {clause.draftTextEn}
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      [
                        { id: 'APPROVE_AS_WRITTEN' as UspiAuditAction, label: '核准原稿 (无误)' },
                        { id: 'REDLINE_FIX_ERROR' as UspiAuditAction, label: '标红纠错 (有缺陷)' },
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
              提交全部 48h FDA IR + USPI 标审意见并揭晓终审 Action Letter！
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
                  FDA PDUFA Action Letter · 终审战绩与商业价值裁决
                </div>
                <h2 className="mt-1 text-2xl font-extrabold">{finalScorecard.verdictTitleZh}</h2>
                <p className="mt-1 max-w-3xl text-xs leading-relaxed opacity-90">
                  {finalScorecard.verdictSubtitleZh}
                </p>
              </div>
              <div className="flex items-center gap-4">
                <div className="text-right">
                  <div className="inline-flex items-center gap-1 text-[11px] font-semibold">
                    <TrendingUp className="h-3.5 w-3.5" /> 假设获批后的模拟峰值销售
                  </div>
                  <div className="font-mono text-2xl font-black">${finalScorecard.peakSalesEstimateB}B / yr</div>
                </div>
                <div className="text-right">
                  <div className="text-[11px] font-semibold">综合总分</div>
                  <div className="font-mono text-2xl font-black">{finalScorecard.overallScore}/100</div>
                </div>
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-900 font-mono text-3xl font-black text-amber-300 shadow">
                  {finalScorecard.letterGrade}
                </div>
              </div>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-5">
              <AxisBar label="科学/定量建模" score={finalScorecard.axes.scientificAccuracy} />
              <AxisBar label="FDA 监管合规" score={finalScorecard.axes.regulatoryCompliance} />
              <AxisBar label="跨部门领导力" score={finalScorecard.axes.crossFunctionalLeadership} />
              <AxisBar label="时间预算效率" score={finalScorecard.axes.efficiencyScore} />
              <AxisBar label="商业标签价值" score={finalScorecard.axes.commercialValue} />
            </div>
          </div>

          {/* Simulated USPI Label Box */}
          <div className="rounded-2xl border border-slate-200 bg-slate-950 p-5 text-slate-100 shadow-sm">
            <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-400">
              <FileText className="h-4 w-4" />
              USPI 模拟审阅记录（Sections 2, 7, 8.6/8.7 & 12.3）
            </div>
            <pre className="whitespace-pre-wrap font-mono text-xs leading-relaxed text-slate-200">
              {finalScorecard.uspiLabelSnippetEn}
            </pre>
          </div>

          <div className="grid gap-5 lg:grid-cols-12">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-7 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <BarChart3 className="h-4 w-4 text-pharma-700" />
                模拟审评意见与商业情景分析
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
                    <strong>Stage 7 48h IR 谈判总评：</strong> {s7Out.summaryZh}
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
                    <strong>Stage 7B USPI 标审挑错成绩（{uspiOut.correctCount}/{uspiOut.totalClauses}）：</strong> {uspiOut.summaryZh}
                  </div>
                  {uspiOut.clauseAudits.map((ca) => (
                    <div
                      key={ca.id}
                      className={`rounded-lg px-2.5 py-1.5 text-[11px] ${
                        ca.isCorrect ? 'bg-emerald-50 text-emerald-900' : 'bg-rose-50 text-rose-900'
                      }`}
                    >
                      <strong>{ca.sectionLabel}：</strong> {ca.verdictZh}
                    </div>
                  ))}
                </div>
              )}

              <div className="space-y-1 rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-800">
                <h3 className="font-bold">模拟事件明细 · 共 {finalScorecard.pmrCount} 项 PMR</h3>
                {finalScorecard.pmrEvents.map((event) => (
                  <p key={event.source}>{event.source} · {event.reasonZh}（{event.count} 项）</p>
                ))}
                <p>已记录暂停事件 {evidenceState.holdEvents.length} 次
                  {evidenceState.holdEvents.map((event) => (
                    <span key={event}> · {event === 'STAGE1_CLINICAL_HOLD' ? 'Stage 1 临床暂停' : 'Stage 5 补充数据暂停'}</span>
                  ))}
                </p>
              </div>

              {/* Cross-Stage Causal Inference Audit Trace */}
              {finalScorecard.evidenceState.causalChainTrace.length > 0 && (
                <div className="rounded-xl border border-pharma-200 bg-pharma-50/40 p-3.5 space-y-2">
                  <div className="text-xs font-bold text-pharma-950">
                    本局证据链复盘（Stage {start.first} → Stage 8）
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
                        {tr.stage}：{tr.eventZh}
                      </div>
                      <div className="mt-0.5 opacity-90">↳ 下游传导效应：{tr.downstreamImpactZh}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-indigo-200 bg-indigo-50/40 p-5 shadow-sm lg:col-span-5 space-y-2.5">
              <div className="flex items-center gap-2 text-sm font-bold text-indigo-950">
                <Eye className="h-4 w-4 text-indigo-700" />
                回顾本局预设参数（#{seed}）
              </div>
              <RevealRow label="预设人体 CL / V" value={`CL = ${asset.physics.humanCl_Lhr} L/hr (预测 ${asset.allometricPrediction.predictedHumanCl_Lhr}) · V = ${asset.physics.humanV_L} L`} />
              <RevealRow label="SAD/MAD 生成参数 β" value={`β = ${asset.physics.dosePropBetaTrue}`} />
              <RevealRow label="Stage 3 Cohort B 隐藏真因" value={`${CONFOUNDER_ZH[asset.physics.cohortBConfounder]} (${asset.physics.cohortBMagnitude}×)`} />
              <RevealRow label="Stage 3 Cohort C 隐藏真因" value={`${CONFOUNDER_ZH[asset.physics.cohortCConfounder]} (${asset.physics.cohortCMagnitude}×)`} />
              <RevealRow label="最优目标剂量 vs 你的选择" value={`预设目标 ${asset.physics.trueOptimalDose_mg} ${asset.physics.doseUnit} · 你选择 ${s5Out?.selectedArm.doseLabel}`} />
              <RevealRow label="总耗时 / 经费 / PMR" value={`${finalScorecard.totalMonths} 月 · $${finalScorecard.totalBudgetM}M · ${finalScorecard.pmrCount} 项 PMR`} />

              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={handleExportReplay}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-pharma-700 py-3 text-xs font-bold text-white hover:bg-pharma-800"
                >
                  <Download className="h-4 w-4" />
                  导出战报 JSON
                </button>
                <button
                  onClick={rollNewSeed}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-slate-900 py-3 text-xs font-bold text-white hover:bg-slate-800"
                >
                  <Dices className="h-4 w-4 text-amber-300" />
                  开启新一局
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
  const [index, setIndex] = useState(0);
  const action = replay.actions[index];
  const run = useMemo(() => runCampaign(replay, replay.actions.slice(0, index + 1)), [replay, index]);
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
            Stage {stage}
          </button>
        ))}
      </div>
      <p className="my-2">{feedback}</p>
      <p>累计 {run.hud.months} 月 · ${run.hud.budget}M · 模型可信度积分 {run.hud.modelCred}</p>
      <details><summary className="cursor-pointer">查看原始选择</summary>
        <pre className="overflow-x-auto">{JSON.stringify(action, null, 2)}</pre>
      </details>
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
