import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  BarChart3,
  CheckCircle2,
  Clock,
  Dices,
  DollarSign,
  Eye,
  FlaskConical,
  Gamepad2,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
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
  computeCampaignScorecard,
  evaluateStage1Fih,
  evaluateStage2Crises,
  evaluateStage3Optimus,
  evaluateStage4ClinPharm,
  generateCampaignAsset,
  simulateStage3DoseArms,
  type CampaignArchetypeId,
  type CampaignStartStage,
  type ClinOpsToleranceChoice,
  type CmcCrisisChoice,
  type PopPkFixChoice,
  type Stage1Decisions,
  type Stage1Outcome,
  type Stage2Decisions,
  type Stage2Outcome,
  type Stage3Decisions,
  type Stage3Outcome,
  type Stage4Decisions,
  type Stage4Outcome,
} from '@web/engine/campaignEngine';

type ActiveStep = 'SETUP' | 'STAGE_1' | 'STAGE_2' | 'STAGE_3' | 'STAGE_4' | 'STAGE_5';

const CAUSE_LABEL_ZH: Record<string, string> = {
  FORMULATION_SHIFT: '商业剂型/批次切换导致相对生物利用度（F_rel）偏移',
  FOOD_EFFECT_FED: 'Cohort B 临床站点改为餐后服药引发强正食物效应',
  METABOLIC_CL_SHIFT: '合并 CYP3A4 抑制剂 / UGT1A1 弱代谢 / ADA 引发清除率（CL）漂移',
  BIOANALYTICAL_ASSAY_DRIFT: '新启用的区域 CRO 生物分析实验室未交叉验证导致系统测定偏倚',
};

const clampScore = (v: number) => Math.max(0, Math.min(100, Math.round(v)));

export const CampaignSimulatorView: React.FC = () => {
  // Campaign setup state
  const [archetype, setArchetype] = useState<CampaignArchetypeId>('ORAL_KINASE');
  const [startStage, setStartStage] = useState<CampaignStartStage>('STAGE_1_FIH');
  const [seed, setSeed] = useState<number>(202604);
  const [step, setStep] = useState<ActiveStep>('SETUP');

  // Generate mutually cross-consistent physics & datasets from (archetype, seed)
  const asset = useMemo(() => generateCampaignAsset(archetype, seed), [archetype, seed]);

  // Stage decisions
  const [s1Dec, setS1Dec] = useState<Stage1Decisions>({
    startingDoseStrategy: 'ALLOMETRIC_BALANCED',
    escalationDesign: 'ATD_TO_BOIN',
    samplingStrategy: 'D_OPTIMAL_BALANCED',
  });
  const [s2Dec, setS2Dec] = useState<Stage2Decisions>({
    popPkFix: 'NO_FIX_KEEP_BASE',
    cmcChoice: 'RBA_BRIDGE_POPPK_POOL',
    clinOpsChoice: 'D_OPTIMAL_ACTUAL_TIME',
  });
  const [s3Dec, setS3Dec] = useState<Stage3Decisions>({
    selectedTier: 'MID',
    optimusDesign: 'RANDOMIZED_2_DOSE_SEAMLESS',
  });
  const [s4Dec, setS4Dec] = useState<Stage4Decisions>({
    ddiStrategy: 'CLINICAL_DDI_PLUS_PBPK',
    qtcStrategy: 'CQTC_WAIVER',
    organStrategy: 'UNBOUND_EXPOSURE_LABEL',
  });

  // Locked stage outcomes
  const [s1Out, setS1Out] = useState<Stage1Outcome | null>(null);
  const [s2Out, setS2Out] = useState<Stage2Outcome | null>(null);
  const [s3Out, setS3Out] = useState<Stage3Outcome | null>(null);
  const [s4Out, setS4Out] = useState<Stage4Outcome | null>(null);

  // Live preview of Stage 2 diagnostics as player tests different PopPK covariate fixes!
  const liveS2Preview = useMemo(() => evaluateStage2Crises(asset, s2Dec), [asset, s2Dec]);

  // Live preview of Stage 3 Phase 2 dose arms incorporating any residual exposure bias from Stage 2
  const residualBias = s2Out ? s2Out.residualExposureBiasPct : 0;
  const stage3Arms = useMemo(
    () => simulateStage3DoseArms(asset, residualBias),
    [asset, residualBias]
  );

  // Cumulative KPI HUD metrics
  const hud = useMemo(() => {
    let months = startStage === 'STAGE_1_FIH' ? 0 : startStage === 'STAGE_2_POPPK_CRISIS' ? 14 : 22;
    let budget = startStage === 'STAGE_1_FIH' ? 0 : startStage === 'STAGE_2_POPPK_CRISIS' ? 6.5 : 11.5;
    let regTrust = 62;
    let opsTrust = 65;
    let modelCred = 65;

    if (s1Out) {
      months += s1Out.monthsElapsed;
      budget += s1Out.budgetSpentM;
      regTrust += s1Out.regTrustDelta;
      opsTrust += s1Out.clinOpsTrustDelta;
      modelCred += s1Out.modelCredibilityDelta;
    }
    if (s2Out) {
      months += s2Out.monthsElapsed;
      budget += s2Out.budgetSpentM;
      regTrust += s2Out.regTrustDelta;
      opsTrust += s2Out.clinOpsTrustDelta;
      modelCred += s2Out.modelCredibilityDelta;
    }
    if (s3Out) {
      months += s3Out.monthsElapsed;
      budget += s3Out.budgetSpentM;
      regTrust += s3Out.regTrustDelta;
      opsTrust += s3Out.clinOpsTrustDelta;
    }
    if (s4Out) {
      months += s4Out.monthsElapsed;
      budget += s4Out.budgetSpentM;
      regTrust += s4Out.regTrustDelta;
      opsTrust += s4Out.clinOpsTrustDelta;
    }

    return {
      months: Number(months.toFixed(1)),
      budget: Number(budget.toFixed(1)),
      regTrust: clampScore(regTrust),
      opsTrust: clampScore(opsTrust),
      modelCred: clampScore(modelCred),
    };
  }, [startStage, s1Out, s2Out, s3Out, s4Out]);

  const finalScorecard = useMemo(() => {
    if (!s3Out || !s4Out) return null;
    return computeCampaignScorecard({
      asset,
      stage1: s1Out,
      stage2: s2Out,
      stage3: s3Out,
      stage4: s4Out,
      regulatoryTrust: hud.regTrust,
      clinOpsTrust: hud.opsTrust,
      modelCredibility: hud.modelCred,
      totalMonths: hud.months,
      totalBudgetM: hud.budget,
    });
  }, [asset, s1Out, s2Out, s3Out, s4Out, hud]);

  const startCampaign = () => {
    setS1Out(null);
    setS2Out(null);
    setS3Out(null);
    setS4Out(null);
    setS2Dec({
      popPkFix: 'NO_FIX_KEEP_BASE',
      cmcChoice: 'RBA_BRIDGE_POPPK_POOL',
      clinOpsChoice: 'D_OPTIMAL_ACTUAL_TIME',
    });
    if (startStage === 'STAGE_1_FIH') setStep('STAGE_1');
    else if (startStage === 'STAGE_2_POPPK_CRISIS') setStep('STAGE_2');
    else setStep('STAGE_3');
  };

  const rollNewSeed = () => {
    const nextSeed = Math.floor(100000 + Math.random() * 899999);
    setSeed(nextSeed);
    setS1Out(null);
    setS2Out(null);
    setS3Out(null);
    setS4Out(null);
    setStep('SETUP');
  };

  // Scatter data split by Cohort A vs Cohort B for Recharts
  const cohortAScatter = useMemo(
    () => liveS2Preview.updatedScatter.filter((p) => p.cohort === 'Cohort A (Base Ph1)'),
    [liveS2Preview]
  );
  const cohortBScatter = useMemo(
    () => liveS2Preview.updatedScatter.filter((p) => p.cohort === 'Cohort B (New Ph1b)'),
    [liveS2Preview]
  );

  const STEPS_NAV: Array<{ id: ActiveStep; label: string }> = [
    { id: 'SETUP', label: '0. 资产建档' },
    { id: 'STAGE_1', label: '1. FIH 转化' },
    { id: 'STAGE_2', label: '2. 数据与部门危机' },
    { id: 'STAGE_3', label: '3. 剂量优化' },
    { id: 'STAGE_4', label: '4. III 期临药标签' },
    { id: 'STAGE_5', label: '5. FDA 终审揭晓' },
  ];

  return (
    <div className="space-y-6">
      {/* Persistent War Room Header & KPI HUD */}
      <div className="rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-900 via-pharma-950 to-indigo-950 p-5 text-white shadow-md">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-300 ring-1 ring-amber-400/30">
              <Gamepad2 className="h-3.5 w-3.5" />
              Interactive Drug Development War Room · 定量模拟盘
            </div>
            <h1 className="mt-2 text-xl font-bold tracking-tight sm:text-2xl">
              {asset.physics.codeName} · {asset.physics.modalityLabel}
            </h1>
            <p className="mt-0.5 text-xs text-slate-300">
              {asset.physics.competitorBenchmark} · 随机物理种子 <span className="font-mono text-amber-300">#{seed}</span>（临床前 PK ↔ GLP 毒理 TK ↔ CMC 剂型 ↔ 虚拟患者队列实时联动运算）
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={rollNewSeed}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-2 text-xs font-semibold text-white ring-1 ring-white/20 transition hover:bg-white/20"
            >
              <Dices className="h-4 w-4 text-amber-300" />
              生成新随机候选药
            </button>
            {step !== 'SETUP' && (
              <button
                onClick={() => setStep('SETUP')}
                className="inline-flex items-center gap-1 rounded-xl bg-white/10 px-3 py-2 text-xs font-medium text-slate-200 ring-1 ring-white/15 hover:bg-white/20"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                返回建档
              </button>
            )}
          </div>
        </div>

        {/* Live KPI Strip */}
        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
          <HudStat icon={Clock} label="累计研发耗时" value={`${hud.months} 月`} tone="sky" />
          <HudStat icon={DollarSign} label="累计临药/临床开销" value={`$${hud.budget}M`} tone="amber" />
          <HudStat icon={ShieldCheck} label="FDA 监管信任度" value={`${hud.regTrust}/100`} tone={hud.regTrust >= 70 ? 'emerald' : hud.regTrust >= 50 ? 'amber' : 'rose'} />
          <HudStat icon={Users} label="跨部门协作信任" value={`${hud.opsTrust}/100`} tone={hud.opsTrust >= 70 ? 'emerald' : 'amber'} />
          <HudStat icon={FlaskConical} label="PopPK 模型可信度" value={`${hud.modelCred}/100`} tone={hud.modelCred >= 70 ? 'emerald' : hud.modelCred >= 50 ? 'amber' : 'rose'} />
        </div>

        {/* Stage Stepper */}
        <div className="mt-4 flex flex-wrap gap-1.5">
          {STEPS_NAV.map((s) => {
            const isCurrent = step === s.id;
            const isCompleted =
              (s.id === 'STAGE_1' && !!s1Out) ||
              (s.id === 'STAGE_2' && !!s2Out) ||
              (s.id === 'STAGE_3' && !!s3Out) ||
              (s.id === 'STAGE_4' && !!s4Out) ||
              (s.id === 'STAGE_5' && !!finalScorecard);
            return (
              <div
                key={s.id}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                  isCurrent
                    ? 'bg-amber-400 text-slate-950 shadow-sm'
                    : isCompleted
                    ? 'bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-400/40'
                    : 'bg-white/5 text-slate-400 ring-1 ring-white/10'
                }`}
              >
                {isCompleted && <CheckCircle2 className="h-3 w-3" />}
                {s.label}
              </div>
            );
          })}
        </div>
      </div>

      {/* =================================================================== */}
      {/* STEP 0: CAMPAIGN SETUP                                              */}
      {/* =================================================================== */}
      {step === 'SETUP' && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-base font-bold text-slate-900">
              第一步：选择要开发的市场竞品原型（底层真值参数随种子动态生成）
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              每个原型都会由单一隐藏真值引擎实时生成相互自洽的多物种临床前 PK、GLP 毒理 TK、CMC 制剂与虚拟临床患者队列，并随机触发真实世界数据与部门突发危机！
            </p>
            <div className="mt-4 grid gap-3 md:grid-cols-3">
              {ARCHETYPE_CATALOG.map((item) => {
                const selected = archetype === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setArchetype(item.id)}
                    className={`rounded-xl border p-4 text-left transition ${
                      selected
                        ? 'border-pharma-600 bg-pharma-50/70 ring-2 ring-pharma-500/20'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-md bg-slate-900 px-2 py-0.5 text-[10px] font-bold text-white">
                        {item.modality}
                      </span>
                      <span className="text-[11px] font-semibold text-pharma-700">{item.competitor}</span>
                    </div>
                    <div className="mt-2 text-sm font-bold text-slate-900">{item.titleZh}</div>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{item.summaryZh}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-5 lg:grid-cols-12">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-7">
              <h2 className="text-base font-bold text-slate-900">第二步：选择模拟切入阶段</h2>
              <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
                {[
                  {
                    id: 'STAGE_1_FIH' as CampaignStartStage,
                    title: '全周期推演（FIH → Filing）',
                    desc: '从临床前异速缩放/GLP TK 定标 FIH 一直打到 FDA 终审！',
                  },
                  {
                    id: 'STAGE_2_POPPK_CRISIS' as CampaignStartStage,
                    title: '直击 Stage 2 突发危机',
                    desc: '空降 Phase 1b：新队列 PopPK 失配 + CMC 停产 FFP + ClinOps 采血窗博弈！',
                  },
                  {
                    id: 'STAGE_3_OPTIMUS_FILING' as CampaignStartStage,
                    title: '直击 Stage 3 剂量优化与申报',
                    desc: '空降 EOP2：Project Optimus 选量 + DDI/QTc/肝肾损 → NDA 终审！',
                  },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    onClick={() => setStartStage(opt.id)}
                    className={`rounded-xl border p-3.5 text-left transition ${
                      startStage === opt.id
                        ? 'border-pharma-600 bg-pharma-50/70 ring-2 ring-pharma-500/20'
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
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-pharma-700">
                  已生成的分子档案预览（隐藏真值加密锁定）
                </div>
                <div className="mt-2 space-y-1.5 text-xs text-slate-700">
                  <div>
                    <strong>候选代号：</strong>
                    <span className="font-mono font-bold text-slate-900">{asset.physics.codeName}</span>
                  </div>
                  <div>
                    <strong>异速缩放预测人 CL：</strong>
                    {asset.allometricPrediction.predictedHumanCl_Lhr} L/hr（斜率 b = {asset.allometricPrediction.exponent}，R² = {asset.allometricPrediction.rSquared}）
                  </div>
                  <div>
                    <strong>制剂与生物药剂学：</strong>
                    {asset.cmcProfile.bcsOrModalityClass}
                  </div>
                  <div>
                    <strong>随机暗雷状态：</strong>
                    <span className="text-amber-700 font-semibold">Cohort B 失配真因已随种子 #{seed} 随机加密生成，待你在 Stage 2 亲手破案！</span>
                  </div>
                </div>
              </div>
              <button
                onClick={startCampaign}
                className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-pharma-700 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-pharma-800"
              >
                <Play className="h-4 w-4" />
                启动定量研发模拟盘（进入推演）
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* STAGE 1: PRE-IND / FIH TRANSLATION                                  */}
      {/* =================================================================== */}
      {step === 'STAGE_1' && (
        <div className="space-y-5">
          <div className="grid gap-5 lg:grid-cols-12">
            {/* Left: Mutually Consistent Preclinical PK + Allometry + GLP TK */}
            <div className="space-y-4 lg:col-span-7">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-slate-900">
                    1A. 多物种临床前 PK 数据表 & 异速缩放拟合（Allometry）
                  </h2>
                  <span className="rounded-full bg-sky-50 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-sky-700">
                    Pred CL_h = {asset.allometricPrediction.predictedHumanCl_Lhr} L/hr (R²={asset.allometricPrediction.rSquared})
                  </span>
                </div>
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 bg-slate-50 text-[11px] text-slate-500">
                      <tr>
                        <th className="px-2.5 py-2">物种</th>
                        <th className="px-2.5 py-2">BW (kg)</th>
                        <th className="px-2.5 py-2">CL (L/hr)</th>
                        <th className="px-2.5 py-2">Vss (L)</th>
                        <th className="px-2.5 py-2">t1/2 (hr)</th>
                        <th className="px-2.5 py-2">F (%)</th>
                        <th className="px-2.5 py-2">fu</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-mono">
                      {asset.preclinicalPk.map((row) => (
                        <tr key={row.species}>
                          <td className="px-2.5 py-2 font-sans font-semibold text-slate-800">{row.species}</td>
                          <td className="px-2.5 py-2">{row.bw_kg}</td>
                          <td className="px-2.5 py-2">{row.cl_Lhr}</td>
                          <td className="px-2.5 py-2">{row.vss_L}</td>
                          <td className="px-2.5 py-2">{row.tHalf_hr}</td>
                          <td className="px-2.5 py-2">{row.bioavailabilityPct}%</td>
                          <td className="px-2.5 py-2">{row.fuPlasma}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="mt-3 h-44 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <ScatterChart margin={{ top: 8, right: 20, bottom: 8, left: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis type="number" dataKey="logBw" name="log10(BW)" unit="" fontSize={10} label={{ value: 'log10(BW kg)', position: 'insideBottom', offset: -2, fontSize: 10 }} />
                      <YAxis type="number" dataKey="logCl" name="log10(CL)" fontSize={10} />
                      <Tooltip cursor={{ strokeDasharray: '3 3' }} />
                      <Scatter name="物种 CL vs BW (含人体预测)" data={asset.allometricPrediction.plotPoints} fill="#0284c7" />
                    </ScatterChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="text-sm font-bold text-slate-900">
                  1B. GLP 4 周毒理毒代动力学（TK）— 与上方动物 PK 严格数学自洽
                </h2>
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 bg-slate-50 text-[11px] text-slate-500">
                      <tr>
                        <th className="px-2 py-2">物种</th>
                        <th className="px-2 py-2">剂量 (mg/kg)</th>
                        <th className="px-2 py-2">AUC (μg·h/mL)</th>
                        <th className="px-2 py-2">游离 AUCu</th>
                        <th className="px-2 py-2">分级</th>
                        <th className="px-2 py-2">关键毒理发现</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {asset.glpToxTable.map((row, idx) => (
                        <tr key={idx}>
                          <td className="px-2 py-2 font-semibold text-slate-800">{row.species}</td>
                          <td className="px-2 py-2 font-mono">{row.dose_mgKg}</td>
                          <td className="px-2 py-2 font-mono">{row.auc0to24_ugHrMl}</td>
                          <td className="px-2 py-2 font-mono">{row.unboundAuc_ugHrMl}</td>
                          <td className="px-2 py-2">
                            <span
                              className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                                row.classification === 'NOAEL'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : row.classification === 'TOXIC'
                                  ? 'bg-rose-50 text-rose-700'
                                  : 'bg-amber-50 text-amber-700'
                              }`}
                            >
                              {row.classification}
                            </span>
                          </td>
                          <td className="px-2 py-2 text-[11px] text-slate-600">{row.findingZh}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* Right: Stage 1 Decision Console */}
            <div className="space-y-4 lg:col-span-5">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
                <h2 className="text-sm font-bold text-slate-900">
                  1C. 临床药理 FIH 决策台（IND 申报方案定标）
                </h2>

                <DecisionGroup
                  title={`决策 1：FIH 起始剂量推导方法（参考：MABEL=${asset.physics.mabel_mg} | NOAEL MRSD=${asset.physics.noaelMrsd_mg} | HNSTD=${asset.physics.hnstdOrStd10_mg} ${asset.physics.doseUnit}）`}
                  value={s1Dec.startingDoseStrategy}
                  onChange={(v) => setS1Dec((p) => ({ ...p, startingDoseStrategy: v as Stage1Decisions['startingDoseStrategy'] }))}
                  options={[
                    { id: 'MABEL_CONSERVATIVE', label: `人源体外 MABEL 保守起始 (${asset.physics.mabel_mg} ${asset.physics.doseUnit})`, desc: 'CD3 双抗/免疫激动剂必选，规避食蟹猴亲和力低估风险。' },
                    { id: 'ALLOMETRIC_BALANCED', label: `异速缩放 + NOAEL 暴露锚定 (${asset.physics.noaelMrsd_mg} ${asset.physics.doseUnit})`, desc: '常规小分子/ADC 黄金平衡路径，兼顾安全与爬坡速度。' },
                    { id: 'AGGRESSIVE_HNSTD', label: `激进 HNSTD/STD10 贴顶起步 (${asset.physics.hnstdOrStd10_mg} ${asset.physics.doseUnit})`, desc: '压缩前期队列，但早期 DLT / Clinical Hold 风险陡增。' },
                  ]}
                />

                <DecisionGroup
                  title="决策 2：Phase 1 剂量递增架构"
                  value={s1Dec.escalationDesign}
                  onChange={(v) => setS1Dec((p) => ({ ...p, escalationDesign: v as Stage1Decisions['escalationDesign'] }))}
                  options={[
                    { id: 'ATD_TO_BOIN', label: '加速滴定（ATD）→ BOIN 贝叶斯递增', desc: '减少亚治疗暴露并比 3+3 提速 ~2.5 个月。' },
                    { id: 'STEP_UP_PRIMING', label: 'Cycle 1 阶梯脱敏递增（Step-Up Dosing）', desc: '专治 CD3 TCE 细胞因子风暴，削平 IL-6 峰值 >60%。' },
                    { id: 'TRADITIONAL_3_PLUS_3', label: '传统 3+3 固定规则递增', desc: '保守易懂但耗时偏长、目标 DLT 定位精度低。' },
                  ]}
                />

                <DecisionGroup
                  title="决策 3：Phase 1 PK 采样架构"
                  value={s1Dec.samplingStrategy}
                  onChange={(v) => setS1Dec((p) => ({ ...p, samplingStrategy: v as Stage1Decisions['samplingStrategy'] }))}
                  options={[
                    { id: 'D_OPTIMAL_BALANCED', label: 'D-Optimal 混合密集+稀疏采样（推荐）', desc: 'CL RSE ~10.5%，同时赢得 ClinOps 高依从性。' },
                    { id: 'STRICT_INTENSIVE', label: '全员 12 点严格密集采样', desc: '精度最高（RSE 7.5%），但站点负担重、成本上升。' },
                    { id: 'SPARSE_MINIMAL', label: '极简 3 点稀疏采样', desc: '站点轻松但吸收/清除共线性严重（RSE ~30%）。' },
                  ]}
                />

                <button
                  onClick={() => setS1Out(evaluateStage1Fih(asset, s1Dec))}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-pharma-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-pharma-800"
                >
                  运行 IND 审评与 Phase 1 队列模拟
                </button>

                {s1Out && (
                  <div
                    className={`rounded-xl border p-4 text-xs ${
                      s1Out.verdictTone === 'rose'
                        ? 'border-rose-300 bg-rose-50 text-rose-900'
                        : s1Out.verdictTone === 'emerald'
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                        : 'border-amber-300 bg-amber-50 text-amber-900'
                    }`}
                  >
                    <div className="font-bold">
                      {s1Out.clinicalHoldTriggered
                        ? '🚨 FDA CLINICAL HOLD 警报！'
                        : '✅ Phase 1 执行模拟结果'}
                    </div>
                    <p className="mt-1.5 leading-relaxed">{s1Out.summaryZh}</p>
                    <div className="mt-2.5 grid grid-cols-3 gap-2 font-mono text-[11px]">
                      <div>DLT/CRS: <strong>{s1Out.dltOrCrsRatePct}%</strong></div>
                      <div>CL RSE: <strong>{s1Out.clRsePct}%</strong></div>
                      <div>耗时: <strong>{s1Out.monthsElapsed}m</strong></div>
                    </div>
                    <button
                      onClick={() => setStep('STAGE_2')}
                      className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
                    >
                      进入 Stage 2：真实世界数据异常与跨部门连环危机
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* STAGE 2: DYNAMIC COHORT POPPK MISMATCH + CMC FFP + CLINOPS CRISES   */}
      {/* =================================================================== */}
      {step === 'STAGE_2' && (
        <div className="space-y-5">
          {/* Crisis A: Live Cohort B PopPK Mismatch Forensics & Real-Time Recalculation */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-700">
                  <AlertTriangle className="h-4 w-4" />
                  突发危机 A：新入组临床 Cohort B 数据严重偏离既有 PopPK 模型！
                </div>
                <p className="mt-0.5 text-xs text-slate-600">
                  请先检查下方 Cohort A vs Cohort B 元数据异常线索，再实时切换不同 PopPK 协变量修正方案，观察右侧 DV vs PRED 与 CWRES 残差散点图及 ΔOFV 的即时变化！
                </p>
              </div>
              <div className="flex items-center gap-2 font-mono text-xs">
                <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-bold text-slate-800">
                  ΔOFV: <span className={liveS2Preview.deltaOfv < -20 ? 'text-emerald-700' : 'text-rose-700'}>{liveS2Preview.deltaOfv}</span>
                </span>
                <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-bold text-slate-800">
                  Cohort B Mean CWRES:{' '}
                  <span className={Math.abs(liveS2Preview.updatedCohortBMeanCwres) < 0.4 ? 'text-emerald-700' : 'text-rose-700'}>
                    {liveS2Preview.updatedCohortBMeanCwres}
                  </span>
                </span>
              </div>
            </div>

            <div className="mt-4 grid gap-5 lg:grid-cols-12">
              {/* Clues & Fix Selector */}
              <div className="space-y-3 lg:col-span-5">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    临床数据库 & 生物分析元数据法医比对表（Forensic Clues）
                  </div>
                  <div className="space-y-2 text-[11px]">
                    {asset.cohortClues.map((clue) => (
                      <div
                        key={clue.metric}
                        className={`rounded-lg border p-2 ${
                          clue.flagged
                            ? 'border-amber-300 bg-amber-50/80'
                            : 'border-slate-200 bg-white'
                        }`}
                      >
                        <div className="font-bold text-slate-800">{clue.metric}</div>
                        <div className="mt-0.5 text-slate-500">Cohort A: {clue.cohortA}</div>
                        <div className={clue.flagged ? 'font-semibold text-amber-900' : 'text-slate-600'}>
                          Cohort B: {clue.cohortB}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <DecisionGroup
                  title="选择你的 PopPK 模型诊断修正方案（实时刷新散点图与 ΔOFV）"
                  value={s2Dec.popPkFix}
                  onChange={(v) => setS2Dec((p) => ({ ...p, popPkFix: v as PopPkFixChoice }))}
                  options={[
                    { id: 'NO_FIX_KEEP_BASE', label: '维持原基础模型（不加协变量）', desc: '基线参照，保留原始 Cohort B 残差偏倚。' },
                    { id: 'FIX_FORMULATION', label: '引入剂型/批次相对生物利用度协变量 (F_rel / FORM)', desc: '怀疑商业片/新工艺批次改变了 F1。' },
                    { id: 'FIX_FOOD', label: '引入进餐状态协变量 (FOOD / Fed vs Fasted)', desc: '怀疑 Cohort B 餐后给药引发正食物效应。' },
                    { id: 'FIX_METABOLIC_CL', label: '引入清除率协变量 (CYP3A / UGT1A1 PGx / ADA on CL)', desc: '怀疑合并用药、基因型或 ADA 改变了清除率。' },
                    { id: 'FIX_ASSAY_REVALIDATE', label: '启动 CRO 生物分析跨实验室校准与 ISR 复测', desc: '怀疑区域实验室测定偏倚或 ex-vivo 不稳定。' },
                  ]}
                />
              </div>

              {/* Real-time DV vs PRED & CWRES vs Time Scatter Plots */}
              <div className="space-y-4 lg:col-span-7">
                <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                  <div className="mb-1 text-xs font-semibold text-slate-700">
                    实时 Goodness-of-Fit 图 1：观测浓度 DV vs 模型群体预测 PRED（ng/mL）
                  </div>
                  <div className="h-52 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <ScatterChart margin={{ top: 8, right: 16, bottom: 8, left: 4 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis type="number" dataKey="predUpdated_ngMl" name="PRED" fontSize={10} />
                        <YAxis type="number" dataKey="dv_ngMl" name="DV" fontSize={10} />
                        <ZAxis range={[22, 22]} />
                        <Tooltip cursor={{ strokeDasharray: '3 3' }} />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                        <Scatter name="Cohort A (Base Ph1)" data={cohortAScatter} fill="#0284c7" fillOpacity={0.65} />
                        <Scatter name="Cohort B (New Ph1b)" data={cohortBScatter} fill="#e11d48" fillOpacity={0.75} />
                      </ScatterChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                  <div className="mb-1 text-xs font-semibold text-slate-700">
                    实时 Goodness-of-Fit 图 2：条件加权残差 CWRES vs 采样时间（目标：红蓝均匀分布在 0 线两侧 ±2 内）
                  </div>
                  <div className="h-52 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <ScatterChart margin={{ top: 8, right: 16, bottom: 8, left: 4 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis type="number" dataKey="time_hr" name="Time (hr)" unit="h" fontSize={10} />
                        <YAxis type="number" dataKey="cwresUpdated" name="CWRES" domain={[-4, 5]} fontSize={10} />
                        <ZAxis range={[22, 22]} />
                        <Tooltip cursor={{ strokeDasharray: '3 3' }} />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                        <ReferenceLine y={0} stroke="#0f172a" strokeWidth={1.5} />
                        <ReferenceLine y={2} stroke="#94a3b8" strokeDasharray="4 4" />
                        <ReferenceLine y={-2} stroke="#94a3b8" strokeDasharray="4 4" />
                        <Scatter name="Cohort A CWRES" data={cohortAScatter} fill="#0284c7" fillOpacity={0.6} />
                        <Scatter name="Cohort B CWRES" data={cohortBScatter} fill="#e11d48" fillOpacity={0.8} />
                      </ScatterChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div
                  className={`rounded-xl border p-3 text-xs ${
                    liveS2Preview.diagnosisCorrect
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                      : 'border-amber-200 bg-amber-50 text-amber-900'
                  }`}
                >
                  <strong>模型诊断实时反馈：</strong> {liveS2Preview.crisisASummaryZh}
                </div>
              </div>
            </div>
          </div>

          {/* Crisis B (CMC FFP) & Crisis C (ClinOps Tolerance) side-by-side */}
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-700">
                <AlertTriangle className="h-4 w-4" />
                突发危机 B：CMC 宣布 {asset.cmcProfile.ffpStockWeeksLeft} 周后停产早期剂型！
              </div>
              <p className="rounded-lg bg-amber-50/80 p-3 text-xs leading-relaxed text-amber-950">
                {asset.cmcProfile.cmcAlertSummaryZh}
              </p>
              <DecisionGroup
                title="如何处理剩余试验用药与商业剂型衔接？"
                value={s2Dec.cmcChoice}
                onChange={(v) => setS2Dec((p) => ({ ...p, cmcChoice: v as CmcCrisisChoice }))}
                options={[
                  {
                    id: 'RBA_BRIDGE_POPPK_POOL',
                    label: '暴露等效微调换药 + 精简交叉 rBA + PopPK 剂型协变量（F_rel/Ka）池化',
                    desc: '临床零停摆、严格记录 FORM/餐态，FDA 2022 BA/食物效应指南满分路径！',
                  },
                  {
                    id: 'BLIND_SAME_DOSE_SWAP',
                    label: '迎合进度：不调剂量直接盲换新商业剂型',
                    desc: '零成本最省事，但直接引入未校准系统暴露偏倚与严重毒理/发补风险。',
                  },
                  {
                    id: 'PAUSE_REMAKE_FFP',
                    label: '立即暂停试验 8.5 个月，花 $4.2M 强行重做早期 FFP 批次',
                    desc: '短期零暴露偏移，但严重延误上市窗口且进 III 期前仍需二次切换。',
                  },
                ]}
              />
              <div className="rounded-lg bg-slate-50 p-2.5 text-[11px] text-slate-700">
                实时暴露残留偏倚估算：<strong>{liveS2Preview.residualExposureBiasPct}%</strong> · {liveS2Preview.crisisBSummaryZh}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-700">
                <Users className="h-4 w-4" />
                突发危机 C：ClinOps 要求放宽 PK 采血时间窗并砍掉一半采血点！
              </div>
              <p className="rounded-lg bg-indigo-50/80 p-3 text-xs leading-relaxed text-indigo-950">
                ClinOps 抱怨多个临床中心频发 ±5 min 采血窗方案偏离（Protocol Deviation），强烈要求将窗放宽至 ±30 min、从 10 点砍至 5 点，甚至提议“护士统一按计划时间（Nominal Time）填表省事”。
              </p>
              <DecisionGroup
                title="临床药理如何回应 ClinOps 的采血窗修改请求？"
                value={s2Dec.clinOpsChoice}
                onChange={(v) => setS2Dec((p) => ({ ...p, clinOpsChoice: v as ClinOpsToleranceChoice }))}
                options={[
                  {
                    id: 'D_OPTIMAL_ACTUAL_TIME',
                    label: '同意 D-Optimal 5 点 + ±30 min 宽窗，但铁律强制记录精确实际采血时间（Actual Time）',
                    desc: 'NONMEM/NLME 按真实时间拟合几乎零偏倚，同时彻底解放站点！',
                  },
                  {
                    id: 'ALLOW_NOMINAL_TIME',
                    label: '同意宽窗且允许站点按计划时间（Nominal Time）填表',
                    desc: '极大讨好 ClinOps，但吸收峰/谷时间错位将摧毁 Ka/Cmax 与 η-Shrinkage！',
                  },
                  {
                    id: 'REFUSE_KEEP_STRICT',
                    label: '强硬否决：寸步不让死守 ±5 min 窗口与 10 点密集采血',
                    desc: '数据最完美，但站点反感、方案偏离暴涨且拖慢入组 2.5 个月。',
                  },
                ]}
              />
              <div className="rounded-lg bg-slate-50 p-2.5 text-[11px] text-slate-700">
                蒙特卡洛时间抖动仿真：Cmax 估计偏倚 <strong>{liveS2Preview.cmaxBiasPct}%</strong> | CL η-Shrinkage{' '}
                <strong className={liveS2Preview.etaShrinkagePct > 30 ? 'text-rose-700' : 'text-emerald-700'}>
                  {liveS2Preview.etaShrinkagePct}%
                </strong>{' '}
                · {liveS2Preview.crisisCSummaryZh}
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              onClick={() => {
                setS2Out(liveS2Preview);
                setStep('STAGE_3');
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-pharma-700 px-6 py-3 text-sm font-bold text-white shadow-sm hover:bg-pharma-800"
            >
              锁定 Stage 2 危机决策并进入 Stage 3：Project Optimus 剂量优化
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* STAGE 3: PROJECT OPTIMUS VIRTUAL PHASE 2 DOSE OPTIMIZATION          */}
      {/* =================================================================== */}
      {step === 'STAGE_3' && (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900">
                3A. 虚拟 Phase 2 三剂量暴露-疗效 vs 累积毒性（含前序剂型偏差 {residualBias}%）
              </h2>
              <span className="text-[11px] text-slate-500">
                净效用 = ORR − 0.85×Gr3毒性 − 0.25×减量率
              </span>
            </div>

            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={stage3Arms} margin={{ top: 10, right: 16, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="doseLabel" fontSize={11} />
                  <YAxis unit="%" fontSize={11} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="orrPct" name="客观缓解率 ORR (%)" fill="#0284c7" barSize={28} radius={[4, 4, 0, 0]} />
                  <Bar dataKey="grade3ToxPct" name="累积 3 级毒性 (%)" fill="#e11d48" barSize={28} radius={[4, 4, 0, 0]} />
                  <Line type="monotone" dataKey="netUtility" name="综合临床净效用" stroke="#059669" strokeWidth={2.5} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] text-slate-500">
                  <tr>
                    <th className="px-2.5 py-2">候选剂量组</th>
                    <th className="px-2.5 py-2">中位 AUC</th>
                    <th className="px-2.5 py-2">ORR (%)</th>
                    <th className="px-2.5 py-2">Gr≥3 毒性</th>
                    <th className="px-2.5 py-2">被迫减量率</th>
                    <th className="px-2.5 py-2">净效用</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono">
                  {stage3Arms.map((a) => (
                    <tr key={a.tier} className={s3Dec.selectedTier === a.tier ? 'bg-pharma-50/70' : ''}>
                      <td className="px-2.5 py-2 font-sans font-bold text-slate-900">{a.doseLabel} ({a.tier})</td>
                      <td className="px-2.5 py-2">{a.medianAuc_ugHrMl}</td>
                      <td className="px-2.5 py-2 text-sky-700 font-semibold">{a.orrPct}%</td>
                      <td className="px-2.5 py-2 text-rose-700 font-semibold">{a.grade3ToxPct}%</td>
                      <td className="px-2.5 py-2">{a.doseReductionPct}%</td>
                      <td className="px-2.5 py-2 text-emerald-700 font-bold">{a.netUtility}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5 space-y-4">
            <h2 className="text-sm font-bold text-slate-900">3B. EOP2 关键决策：注册剂量与试验架构</h2>
            <DecisionGroup
              title="选择推进至注册性 III 期的目标剂量"
              value={s3Dec.selectedTier}
              onChange={(v) => setS3Dec((p) => ({ ...p, selectedTier: v as Stage3Decisions['selectedTier'] }))}
              options={stage3Arms.map((a) => ({
                id: a.tier,
                label: `${a.doseLabel}（ORR ${a.orrPct}% / Gr≥3 毒性 ${a.grade3ToxPct}%）`,
                desc: `被迫减量率 ${a.doseReductionPct}% · 综合净效用 ${a.netUtility}`,
              }))}
            />

            <DecisionGroup
              title="选择向 FDA OCE 提报的剂量优化与注册架构"
              value={s3Dec.optimusDesign}
              onChange={(v) => setS3Dec((p) => ({ ...p, optimusDesign: v as Stage3Decisions['optimusDesign'] }))}
              options={[
                { id: 'RANDOMIZED_2_DOSE_SEAMLESS', label: '无缝随机双剂量 II/III 期（Seamless Phase 2/3）', desc: 'Project Optimus 标杆方案，兼顾 FDA 认可与上市速度。' },
                { id: 'SINGLE_ARM_MTD', label: '直接单臂 MTD 抢跑加速批准', desc: '省 3 个月但面临 PI3K ODAC 16–0 式否决与确证失败风险！' },
                { id: 'STANDALONE_3_DOSE', label: '独立三剂量随机 II 期后再开 III 期', desc: '证据极充分，但额外消耗 7 个月与 $6.5M。' },
              ]}
            />

            <button
              onClick={() => {
                setS3Out(evaluateStage3Optimus(asset, s3Dec, residualBias));
                setStep('STAGE_4');
              }}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-pharma-700 px-4 py-3 text-xs font-bold text-white hover:bg-pharma-800"
            >
              锁定注册剂量，进入 Stage 4：III 期临药与标签收官
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* STAGE 4: PHASE 3 DDI, QTC & ORGAN IMPAIRMENT STRATEGY               */}
      {/* =================================================================== */}
      {step === 'STAGE_4' && (
        <div className="space-y-5">
          {s3Out && (
            <div className="rounded-xl border border-pharma-200 bg-pharma-50/70 p-4 text-xs text-pharma-950">
              <strong>Stage 3 EOP2 审评反馈：</strong> {s3Out.summaryZh}
            </div>
          )}

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-5">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Stage 4：NDA / BLA 申报前临床药理与标签收官战略
              </h2>
              <div className="mt-2 flex flex-wrap gap-2 text-xs">
                <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-mono">
                  主要酶/转运体通路 fm = <strong>{asset.physics.fmCyp3aOrUgt}</strong>
                </span>
                <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-mono">
                  血浆游离分数 fu = <strong>{asset.physics.humanFu}</strong>
                </span>
                <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-mono">
                  hERG IC50 / 游离 Cmax 安全窗 = <strong>{asset.physics.hergMarginRatio}×</strong>
                </span>
              </div>
            </div>

            <div className="grid gap-4 lg:grid-cols-3">
              <DecisionGroup
                title="1. DDI 评价策略（ICH M12）"
                value={s4Dec.ddiStrategy}
                onChange={(v) => setS4Dec((p) => ({ ...p, ddiStrategy: v as Stage4Decisions['ddiStrategy'] }))}
                options={[
                  { id: 'CLINICAL_DDI_PLUS_PBPK', label: '强抑制剂临床 DDI 锚定 + 验证型 PBPK 外推', desc: '高 fm 小分子/ADC 载荷的零发补黄金方案。' },
                  { id: 'PBPK_WAIVER_ONLY', label: '纯 PBPK 豁免（或仅评估双抗细胞因子 DDI）', desc: 'CD3 双抗最省钱最优；高 fm 小分子易被 FDA 驳回。' },
                  { id: 'DEFER_TO_PMR', label: '全部推迟到上市后 PMR 补做', desc: 'NDA 遭遇黑框禁忌限制与多项 PMR。' },
                ]}
              />

              <DecisionGroup
                title="2. 心脏安全 QTc 策略（ICH E14/S7B）"
                value={s4Dec.qtcStrategy}
                onChange={(v) => setS4Dec((p) => ({ ...p, qtcStrategy: v as Stage4Decisions['qtcStrategy'] }))}
                options={[
                  { id: 'CQTC_WAIVER', label: '高质量密集配对 ECG + 浓度-QTc 豁免 TQT', desc: 'hERG 安全窗充足时可省 $2.5M 并加速 2 个月！' },
                  { id: 'STANDALONE_TQT', label: '开展独立 TQT（Thorough QT）研究', desc: '安全边界窄时最稳妥，额外耗资 $2.8M。' },
                  { id: 'MINIMAL_ECG', label: '仅采集常规安全 ECG，不做 C-QTc 建模', desc: 'NDA 必然触发重大心脏安全发补。' },
                ]}
              />

              <DecisionGroup
                title="3. 肝/肾损伤特殊人群标签策略"
                value={s4Dec.organStrategy}
                onChange={(v) => setS4Dec((p) => ({ ...p, organStrategy: v as Stage4Decisions['organStrategy'] }))}
                options={[
                  { id: 'UNBOUND_EXPOSURE_LABEL', label: '基于游离暴露（AUC_u）定标并匹配商业片规格', desc: '完美应对低白蛋白 fu 漂移，赢得洁净 USPI Section 8.6/8.7。' },
                  { id: 'TOTAL_EXPOSURE_ONLY', label: '仅用总暴露（Total AUC）评估调量', desc: '低 fu 药物忽视蛋白结合变化，易遭 FDA 2024/2026 指南发补。' },
                  { id: 'EXCLUDE_ALL_IMPAIRED', label: '直接排除所有中重度肝肾损人群', desc: '商业标签被迫禁忌，白白丢掉 ~20% 患者市场。' },
                ]}
              />
            </div>

            <div className="flex justify-end">
              <button
                onClick={() => {
                  setS4Out(evaluateStage4ClinPharm(asset, s4Dec));
                  setStep('STAGE_5');
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-sm font-bold text-white shadow-sm hover:bg-emerald-700"
              >
                <Sparkles className="h-4 w-4" />
                提交 NDA / BLA 申报并揭晓 FDA 终审裁决与底层真值！
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* STAGE 5: FDA MULTI-DISCIPLINE SCORECARD & GROUND-TRUTH REVEAL       */}
      {/* =================================================================== */}
      {step === 'STAGE_5' && finalScorecard && (
        <div className="space-y-5">
          {/* Verdict Banner */}
          <div
            className={`rounded-2xl border p-6 shadow-sm ${
              finalScorecard.verdict === 'FIRST_CYCLE_CLEAN_APPROVAL'
                ? 'border-emerald-300 bg-gradient-to-r from-emerald-50 to-teal-50 text-emerald-950'
                : finalScorecard.verdict === 'APPROVAL_WITH_PMR'
                ? 'border-amber-300 bg-gradient-to-r from-amber-50 to-yellow-50 text-amber-950'
                : 'border-rose-300 bg-gradient-to-r from-rose-50 to-red-50 text-rose-950'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider">
                  <Award className="h-4 w-4" />
                  FDA NDA / BLA Action Letter · 终审战绩裁决
                </div>
                <h2 className="mt-1 text-2xl font-extrabold">{finalScorecard.verdictTitleZh}</h2>
                <p className="mt-1 max-w-3xl text-xs leading-relaxed opacity-90">
                  {finalScorecard.verdictSubtitleZh}
                </p>
              </div>
              <div className="flex items-center gap-4">
                <div className="text-right">
                  <div className="text-[11px] font-semibold uppercase opacity-75">综合战绩总分</div>
                  <div className="font-mono text-3xl font-black">{finalScorecard.overallScore} / 100</div>
                </div>
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-900 font-mono text-3xl font-black text-amber-300 shadow">
                  {finalScorecard.letterGrade}
                </div>
              </div>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-4">
              <AxisBar label="科学/定量建模准确度" score={finalScorecard.axes.scientificAccuracy} />
              <AxisBar label="FDA 监管合规与对齐" score={finalScorecard.axes.regulatoryCompliance} />
              <AxisBar label="跨部门协作领导力" score={finalScorecard.axes.crossFunctionalLeadership} />
              <AxisBar label="时间与预算控制效率" score={finalScorecard.axes.efficiencyScore} />
            </div>
          </div>

          <div className="grid gap-5 lg:grid-cols-12">
            {/* FDA Multi-Discipline Review */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-7 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <BarChart3 className="h-4 w-4 text-pharma-700" />
                FDA 多学科审评组意见（Multi-Discipline Review Summary）
              </div>
              <div className="space-y-2.5">
                {finalScorecard.disciplineReviews.map((rev) => (
                  <div key={rev.discipline} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900">{rev.discipline}</span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          rev.status === 'PASS'
                            ? 'bg-emerald-100 text-emerald-800'
                            : rev.status === 'CONDITIONAL'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {rev.status}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{rev.commentZh}</p>
                  </div>
                ))}
              </div>
              {s4Out && (
                <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-700">
                  <strong>Stage 4 审评细项：</strong> {s4Out.summaryZh}
                </div>
              )}
            </div>

            {/* Ground Truth Physics Reveal */}
            <div className="rounded-2xl border border-indigo-200 bg-indigo-50/40 p-5 shadow-sm lg:col-span-5 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-indigo-950">
                <Eye className="h-4 w-4 text-indigo-700" />
                隐藏底层“上帝视角”真值揭秘（TrueDrugPhysics #{seed}）
              </div>
              <div className="space-y-2 text-xs text-slate-700">
                <RevealRow label="真实人体清除率 CL_true" value={`${asset.physics.humanCl_Lhr} L/hr（异速预测 ${asset.allometricPrediction.predictedHumanCl_Lhr} L/hr）`} />
                <RevealRow label="真实人体分布容积 V_true" value={`${asset.physics.humanV_L} L`} />
                <RevealRow label="真实最优平衡注册剂量" value={`${asset.physics.trueOptimalDose_mg} ${asset.physics.doseUnit}（你选择了 ${s3Out?.selectedArm.doseLabel}）`} />
                <RevealRow label="Stage 2 Cohort B 隐藏失配真因" value={`${CAUSE_LABEL_ZH[asset.physics.cohortBMismatchCause]}（幅度 ${asset.physics.cohortBMismatchMagnitude}×）`} />
                <RevealRow label="商业剂型真实相对生物利用度" value={`${asset.cmcProfile.trueTabletFrelVsFfp}×（高脂餐 ${asset.cmcProfile.trueHighFatFoodMult}×）`} />
                <RevealRow label="最终耗时 / 费用 / PMR 数" value={`${finalScorecard.totalMonths} 月 · $${finalScorecard.totalBudgetM}M · ${finalScorecard.pmrCount} 项 PMR`} />
              </div>

              <button
                onClick={rollNewSeed}
                className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-xs font-bold text-white hover:bg-slate-800"
              >
                <Dices className="h-4 w-4 text-amber-300" />
                开启新一局（随机生成全新竞品分子与暗雷危机）
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// --- Helper subcomponents ---

const HudStat: React.FC<{
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  tone: 'sky' | 'amber' | 'emerald' | 'rose';
}> = ({ icon: Icon, label, value, tone }) => {
  const toneColor = {
    sky: 'text-sky-300',
    amber: 'text-amber-300',
    emerald: 'text-emerald-300',
    rose: 'text-rose-300',
  }[tone];
  return (
    <div className="rounded-xl bg-white/5 px-3 py-2 ring-1 ring-white/10">
      <div className="flex items-center gap-1.5 text-[10px] font-medium text-slate-300">
        <Icon className={`h-3.5 w-3.5 ${toneColor}`} />
        {label}
      </div>
      <div className={`mt-0.5 font-mono text-sm font-bold ${toneColor}`}>{value}</div>
    </div>
  );
};

const DecisionGroup: React.FC<{
  title: string;
  value: string;
  onChange: (val: string) => void;
  options: Array<{ id: string; label: string; desc: string }>;
}> = ({ title, value, onChange, options }) => (
  <div className="space-y-1.5">
    <div className="text-xs font-bold text-slate-800">{title}</div>
    <div className="space-y-1.5">
      {options.map((opt) => {
        const active = value === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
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
    <div className="mt-0.5 font-medium text-slate-900">{value}</div>
  </div>
);
