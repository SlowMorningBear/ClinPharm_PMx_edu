import { useState } from 'react';
import { phase3Formula } from './CampaignMath';
import { PlotMath } from './PlotMath';
import type { SimulatorType } from '@library/schema/schemas';
import { useLanguage, useText } from '../i18n';
import { PHASE3_RULES, phase3AtSize, STAGE3_RULES, type CampaignAsset } from '../engine/campaignEngine';
import { runCampaign, type CampaignAction, type CampaignConfig, type CampaignDrafts, type StageNumber } from '../engine/campaignRun';
import { alternatives, comparePlans, type CampaignResult, cohortDays, doseSlope, blqThreshold, supplyGap,
  accrualMonths, unboundRatio, responseHours, displayPct } from '../engine/campaignExperiments';

type Step = StageNumber | 8;
type Props = {
  step: Step;
  actions: CampaignAction[];
  config: CampaignConfig;
  asset: CampaignAsset;
  choices?: CampaignDrafts;
  apply?: (action: CampaignAction) => void;
};

function Rationale({ step, asset }: Pick<Props, 'step' | 'asset'>) {
  const related: Partial<Record<Step, SimulatorType>> = {
    1: asset.physics.archetype === 'CD3_TCE' ? 'tce_mabel_sud' : 'fih_starting_dose_translator',
    2: 'fih_sad_mad_escalation', 3: 'poppk_gof_diagnostics', 4: 'doptimal_fim_design',
    5: 'optimus_er_tradeoff', 6: 'organ_impairment_label', 7: 'ddi_cqtc_lab',
  };
  const t = useText();
  const content = {
    1: [
      t('首次人体给药最需要防范什么风险？', 'Which risk should drive the first human dose?'),
      t('先分别估计引起生物效应和接近毒性阈值的暴露。免疫激动剂在远低于动物毒性阈值时就可能有活性。跨物种清除率只能帮助估算暴露。', 'Compare the exposures expected to produce biological activity and toxicity. An immune agonist may be active far below the animal toxicity threshold. Cross-species clearance helps translate dose to exposure.'),
      t('核对靶点相关性、哨兵给药间隔和暂停规则。首例和同组后续受试者均须满足方案规定的观察要求。', 'Check target relevance, sentinel dosing intervals and stopping rules. Verify the required observation window for both the sentinel and the rest of the cohort.'),
      t('提前安排样本转运和检测。并行工作可缩短等待时间，仍须等到安全观察结束且数据通过审查才能升级。', 'Book sample transport and assays early. Parallel work can reduce waiting time. Escalation still requires complete safety observation and review.'),
    ],
    2: [
      t('高剂量点对结论有多大影响？', 'How much does the highest dose influence the conclusion?'),
      t('在幂模型中，斜率 β 描述剂量按比例增加时暴露如何改变。先核对采样窗、进食状态和测定范围，再考虑吸收或清除饱和。', 'In a power model, the slope β describes how exposure scales with dose. Check sampling windows, meal status and assay range before attributing curvature to saturation of absorption or clearance.'),
      t('在已通过安全审查的低剂量组补充入组时，让暴露和药效采样配对，并确认活检负担与知情同意范围。', 'For backfill at cleared doses, pair PK and PD sampling. Check biopsy burden and the scope of consent.'),
      t('经方案许可，补充入组可与后续递增并行。低剂量数据缺失可能使后面的剂量比较返工。', 'If the protocol permits, backfill can run alongside escalation. Missing low-dose data may force a later dose comparison to be repeated.'),
    ],
    3: [
      t('队列间的残差差异来自患者还是实验室？', 'Do residuals differ because of the patients or the laboratory?'),
      t('先按队列和时间查看预测误差。一次加入一个有机制依据的因素，比较偏倚、区间覆盖率和收缩程度。目标函数下降本身不足以证明因果关系。', 'Examine errors by cohort and time. Add one plausible factor at a time and compare bias, interval coverage and shrinkage. A lower objective function alone cannot establish causality.'),
      t('核实实际给药时间、批号、实验室和定量下限。删除低浓度记录可能扭曲末端斜率，需评估删失机制。', 'Verify dose times, lots, laboratories and limits of quantification. Dropping low concentrations may distort the terminal slope. Examine the censoring mechanism.'),
      t('先核查数据，再排定敏感性分析顺序，可减少反复拟合错误数据的时间。', 'Check the data first and prioritize sensitivity analyses to avoid repeatedly fitting a model to faulty records.'),
    ],
    4: [
      t('供应变更会改变患者暴露吗？', 'Could a supply change alter exposure?'),
      t('同一标示剂量下，暴露仍可能随生物利用度、效价或递送方式改变。分别核对 AUC 与峰浓度，平均暴露相近也可能掩盖峰值风险。', 'At the same nominal dose, bioavailability, potency or delivery may change. Compare AUC and peak concentration separately. Similar average exposure can conceal peak-related risk.'),
      t('追踪受试者、批号和实际采样时刻。按产品特征决定需要哪些可比性、桥接和放行证据。', 'Link each participant to the lot and actual sampling times. Tailor comparability, bridging and release evidence to the product.'),
      t('把供货期限与放行日期放在同一时间轴上。可提前准备桥接方案和检测方法，放行条件仍须逐项满足。', 'Compare the supply deadline with the release date. Prepare the bridge and assays early while retaining every release criterion.'),
    ],
    5: [
      t('更高剂量的额外获益值得吗？', 'Is the incremental benefit at the higher dose worthwhile?'),
      t('疗效趋于平台时，毒性与停药仍可增加。对照预期疗效差和不确定性，区分给定效应下的把握度与纳入效应不确定性的预测成功概率。', 'Toxicity and discontinuation may rise after efficacy plateaus. Compare the expected effect against its uncertainty. Power assumes a fixed effect. Assurance averages over uncertainty in that effect.'),
      t('核对给药中断、剂量下调及停药后如何收集终点。跨剂量随机比较有助于平衡预后因素。', 'Plan endpoint collection after interruptions, reductions and discontinuation. Randomization across doses helps balance prognostic factors.'),
      t('无缝设计可减少两期之间的等待，但应预先规定选组、期中决策和多重性控制。先看增加中心能否真正缩短入组。', 'A seamless design may shorten the gap between phases. Prespecify arm selection, interim decisions and multiplicity control. Check how much adding sites could shorten recruitment.'),
    ],
    6: [
      t('哪些证据会改变用药说明？', 'Which evidence could change the instructions for use?'),
      t('从清除途径、治疗窗和暴露与风险的关系出发。游离分数改变时，总暴露相近并不能保证游离暴露相近。对生物制品还要考虑免疫原性和靶点介导的清除。', 'Start with elimination pathways, the therapeutic window and the exposure–risk relationship. Similar total exposure can mask differences in unbound exposure. For biologics, also consider immunogenicity and target-mediated clearance.'),
      t('按药物类型确认相关分析物。检查肝肾功能分层、合并用药和心电图与浓度采集时间是否匹配。', 'Identify relevant analytes for the modality. Check organ function strata, concomitant medicines and the timing of ECGs relative to PK samples.'),
      t('可在早期试验中前瞻性地配对采集 ECG 和 PK。是否足以减少独立研究取决于数据质量、暴露覆盖和监管沟通。', 'Prospective ECG–PK pairing in early trials may reduce the need for a separate study. This depends on data quality, exposure coverage and regulatory feedback.'),
    ],
    7: [
      t('问询答复能否追溯到原始证据？', 'Can the reviewer trace the response back to its evidence?'),
      t('把每条结论与分析人群、比较方案、效应量及不确定性对应起来。若数据不能排除有临床意义的风险，应明确说明局限。', 'Link each claim to its analysis population, comparator, effect estimate and uncertainty. State when the data cannot rule out a clinically important risk.'),
      t('对照给药记录与最终分析版本，逐条核实剂量、相互作用和特殊人群措辞。只修改有证据支持的条款。', 'Check dosing, interaction and special population wording against dosing records and the final analysis. Support each proposed revision with evidence.'),
      t('数据冻结后可并行复算与起草，最后由独立人员核对数字与说明书。48 小时仅为本局设定。', 'After data freeze, rerun analyses while drafting the response. Allow independent review of the numbers and label at the end. The 48-hour deadline is specific to this exercise.'),
    ],
    8: [
      t('哪项早期选择改变了最终结果？', 'Which early decision changed the outcome?'),
      t('锁定同一情景和其他选择，逐项替换方案。先看直接读数，再检查后续证据、问询和结局。这种比较只能解释本局规则。', 'Keep the scenario and other choices fixed. Change one decision, inspect the immediate readout and then follow the evidence, questions and outcome. This isolates a change within the simulation rules.'),
      t('若上游改变带来新问询，原来的答复策略可能已不合适。回看受影响的人群、数据缺口和说明书条款。', 'If an earlier change leads to a new question, the original response strategy may no longer fit. Revisit the affected population, evidence gaps and labeling.'),
      t('把节省的工期与新增的上市后要求一起比较。时间相同只表示该路径没有计入额外工期。', 'Weigh any time saved against new postmarketing requirements. Equal durations mean that the model assigned no additional time to that path.'),
    ],
  }[step];
  return <article className="space-y-2">
    <h3 className="font-semibold text-slate-900">{content[0]}</h3>
    {[t('依据', 'Rationale'), t('临床操作', 'In practice'), t('工期', 'Timing')].map((label, i) =>
      <p key={i}><strong className="text-blue-800">{label}</strong> · {content[i + 1]}</p>)}
    {related[step] && <a className="inline-block text-blue-700 underline" href={`#/sandbox/${related[step]}`}
      target="_blank" rel="noreferrer">
      {t('在新标签页试用相关模型（参数独立）', 'Explore the related model in a new tab with separate inputs')}
    </a>}
  </article>;
}

function Calculator({ stage, run }: { stage: StageNumber; run: CampaignResult }) {
  const t = useText();
  const [values, set] = useState<Record<number, number>>({});
  const controls: React.ReactNode[] = [];
  function range(label: string, min: number, max: number, initial: number, step = 1) {
    const i = controls.length;
    const value = Math.min(max, Math.max(min, values[i] ?? initial));
    controls.push(<label key={i} className="block min-w-0">
      {label} <b className="text-blue-800">{value}</b>
      <input className="block w-full accent-blue-700" type="range" min={min} max={max} step={step}
        value={value} onChange={e => set({ ...values, [i]: e.currentTarget.valueAsNumber })} />
    </label>);
    return value;
  }
  const calculate = () => {
    switch (stage) {
      case 1: {
        const n = run.stage1!.cohortsNeeded;
        const s = range(t('安全观察（天）', 'Safety observation (days)'), 1, 42, 14);
        const a = range(t('检测周转（天）', 'Assay turnaround (days)'), 1, 28, 7);
        const d = range(t('观察开始至样本可检测（天）', 'Days until samples are ready'), 0, s, 0);
        const { serial, parallel } = cohortDays(n, s, a, d);
        return [t('检测能否与安全观察并行？', 'Can the assay run during safety observation?'),
          'T₁ = n × (s + a)     T₂ = n × max(s, d + a)',
          t(`${n} 个队列依次开展，串行需 ${serial} 天，并行需 ${parallel} 天，最多节省 ${serial - parallel} 天。`, `For ${n} successive cohorts, sequential work takes ${serial} days. Overlap takes ${parallel} days, saving up to ${serial - parallel} days.`),
          t('s 为规定的安全观察期。d 包括采样和运输，样本就绪后才开始检测 a。两项均完成后再审查。未计入入组、审查与队列间隔。', 'Keep the full observation period s. Allow d days for collection and transit before the assay starts. Testing takes a days. Both must finish before review. Recruitment, review and gaps between cohorts are excluded.')];
      }
      case 2: {
        const k = range(t('从最低剂量起纳入的点数', 'Points included from the lowest dose'), 3, 5, 5);
        const slope = doseSlope(run.asset, k);
        const full = doseSlope(run.asset, 5);
        return [t('拟合剂量与暴露的关系', 'Fit the dose–exposure relationship'),
          'β̂ = Σ(x − x̄)(y − ȳ) / Σ(x − x̄)²     AUC(2D) / AUC(D) = 2^β̂',
          t(`全部 5 点斜率为 ${full.toFixed(3)}，当前 ${k} 点为 ${slope.toFixed(3)}。剂量翻倍时，模型预测 AUC 变为原来的 ${(2 ** slope).toFixed(2)} 倍。`, `Slope with all five points ${full.toFixed(3)}. With ${k} points it is ${slope.toFixed(3)}. Doubling the dose gives a predicted AUC ratio of ${(2 ** slope).toFixed(2)}.`),
          t('x 为名义剂量倍数的自然对数，y 为图中模拟 AUC 的自然对数。含截距的等权回归仅用于考察敏感性。不能通过剔除数据点来证明剂量正比性。', 'Use natural logs of nominal dose multiples (x) and simulated AUC (y). This equally weighted fit includes an intercept. Varying the dose range explores sensitivity. Dropping points cannot establish proportionality.')];
      }
      case 3: {
        const { blqCount: b, observationCount: n } = run.stage3!;
        const limit = blqThreshold(n);
        const count = range(t('假设低于定量下限的记录数', 'Hypothetical BLQ count'), 0, n, b);
        return [t('何时触发 BLQ 情景？', 'When does the BLQ rule apply?'),
          `B / n ≥ ${STAGE3_RULES.blqPct}%`,
          t(`本局 ${b}/${n}。假设 B = ${count}，占 ${(100 * count / n).toFixed(2)}%，${count >= limit ? '触发' : '未触发'}规则。至少需要 ${limit} 条。`,
            `Scenario count ${b}/${n}. With B = ${count} (${(100 * count / n).toFixed(2)}%), the rule is ${count >= limit ? 'active' : 'inactive'}. It takes at least ${limit} records.`),
          t('分母 n 包括所有队列和时点，比较时使用未舍入的比例。本阈值仅用于教学。实际分析还要考察低于定量下限的记录出现在何时、哪些人群。', 'The denominator n covers all cohorts and times. Compare the unrounded percentage. This teaching threshold is scenario-specific. In practice, check when and in whom values fall below quantification.')];
      }
      case 4: {
        const w = run.asset.cmcProfile.ffpStockWeeksLeft;
        const bridge = range(t('桥接工作（周）', 'Bridging work (weeks)'), 1, 20, 8);
        const release = range(t('最终放行（周）', 'Final release (weeks)'), 1, 8, 3);
        const gap = supplyGap(w, bridge, release);
        return [t('新供应能否及时就绪？', 'Will the new supply be ready in time?'),
          'G = max(0, B + R − W)',
          t(`可用时间 W = ${w} 周，还需 ${bridge + release} 周。超期 ${gap} 周，余量 ${Math.max(0, w - bridge - release)} 周。`,
            `Window W = ${w} weeks. Work takes ${bridge + release} weeks. Delay ${gap} weeks. Time to spare ${Math.max(0, w - bridge - release)} weeks.`),
          t('假设桥接 B 和最终放行 R 串行，以本局供应变更期限为准。未计入运输、衰变或库存波动。超期时应评估备用供应和暂停入组。', 'Bridging B precedes final release R. Use the scenario supply deadline. This omits transit, decay and stock fluctuations. A delay calls for review of backup supply and enrollment holds.')];
      }
      case 5: {
        const arm = run.stage5!.selectedArm;
        const { minTotalN, maxTotalN, step, targetPct } = PHASE3_RULES;
        const n = range(t('总样本量 N', 'Total sample size N'), minTotalN, maxTotalN, arm.recommendedPhase3N ?? 400, step);
        const sites = range(t('同时开放的中心数 S', 'Sites open together S'), 5, 120, 40, 5);
        const rate = range(t('每中心每月入组人数 r', 'Randomizations per site per month r'), 0.5, 5, 1, 0.5);
        const months = accrualMonths(n, sites, rate);
        const omega = run.evidenceState.effectiveUncertaintyOmegaPct;
        const itt = arm.expectedIttPct!;
        const { sePctPoints, powerPct, assurancePct } = phase3AtSize(itt, omega, n);
        const meets = assurancePct >= targetPct;
        const change = months - accrualMonths(400, sites, rate);
        const delta = change > 0 ? `+${change}` : String(change);
        const summary = t(`每组 ${n / 2} 人 · 入组 ${months} 个月（相对 N = 400 时变化 ${delta} 个月）。把握度 ${displayPct(powerPct)}，预测成功概率 ${displayPct(assurancePct)}，${meets ? '达到' : '未达到'} ${targetPct}% 目标。`,
          `${n / 2} per arm · ${months} months to recruit (${delta} months vs. N = 400). Power ${displayPct(powerPct)}. Assurance ${displayPct(assurancePct)} ${meets ? 'meets' : 'falls short of'} the ${targetPct}% target.`);
        const planning = <PlotMath model="campaign-planning" rows={[phase3Formula(t)]}
          example={t(`${arm.doseLabel} · I ≈ ${displayPct(itt)}，ω = ${omega}%，N = ${n}，SE ≈ ${sePctPoints.toFixed(2)} 个百分点。`,
            `${arm.doseLabel} · I ≈ ${displayPct(itt)}, ω = ${omega}%, N = ${n}, SE ≈ ${sePctPoints.toFixed(2)} percentage points.`)}
          scope={t('把握度假定效应已知。预测成功概率还对独立正态效应不确定性取平均。增加样本量可以降低抽样误差，却无法消除这部分不确定性。仅用于规划练习。',
            'Power assumes a fixed effect. Assurance averages over additional independent normal uncertainty in that effect. Increasing N reduces sampling error but leaves this uncertainty in place. Use for planning practice only.')} />;
        return [t('扩大样本量能否抵消不确定性？', 'Can a larger trial offset uncertainty?'),
          'M = ⌈N / (S × r)⌉', summary,
          t('假设各中心同时开放，入组率稳定且无竞争。向上取整到月，未计入启动、随访和锁库。改变中心数只影响入组时间。',
            'Assume simultaneous opening and steady recruitment without competition. Round up to whole months. Exclude startup, follow-up and database lock. Site count affects recruitment time only.'), planning];
      }
      case 6: {
        const ratio = range(t('总 AUC 比值', 'Total AUC ratio'), 0.5, 3, 1, 0.1);
        const ref = range(t('参照组游离分数（%）', 'Reference unbound (%)'), 1, 100, 5);
        const test = range(t('试验组游离分数（%）', 'Test unbound (%)'), 1, 100, 10);
        return [t('总暴露能代表游离暴露吗？', 'Does total exposure reflect unbound exposure?'),
          'Rᵤ = R × (fu,test / fu,ref)',
          t(`试验组与参照组的游离 AUC 比值为 ${unboundRatio(ratio, ref, test).toFixed(2)}。`, `Test-to-reference unbound AUC ratio is ${unboundRatio(ratio, ref, test).toFixed(2)}.`),
          t('独立的小分子示例。R 为相同分析物在相同时间窗的总 AUC 比值。假设各组游离分数恒定。浓度依赖性结合需对游离浓度曲线积分。', 'Separate small-molecule example. R compares total AUC for the same analyte and interval. Assume a constant unbound fraction within each group. For concentration-dependent binding, integrate the unbound profile.')];
      }
      case 7: {
        const a = range(t('复算（小时）', 'Reanalysis (hours)'), 1, 48, 28);
        const b = range(t('起草（小时）', 'Drafting (hours)'), 1, 48, 20);
        const qc = range(t('复核与签发（小时）', 'Review and approval (hours)'), 1, 24, 8);
        const elapsed = responseHours(a, b, qc);
        return [t('能否在 48 小时内回复？', 'Can the team respond in 48 hours?'),
          'T = max(A, B) + Q',
          t(`串行需 ${a + b + qc} 小时，并行需 ${elapsed} 小时，${elapsed > 48 ? '超期' : '剩余'} ${Math.abs(48 - elapsed)} 小时。`,
            `Sequential work takes ${a + b + qc} hours. With overlap it takes ${elapsed} hours, ${Math.abs(48 - elapsed)} hours ${elapsed > 48 ? 'late' : 'to spare'}.`),
          t('假设复算 A 与起草 B 由不同人员同时开始，数据冻结且结论不变。复核与签发 Q 须在两项完成后进行。结果改变时须另留修订时间。', 'Assume frozen data, stable conclusions and separate teams starting reanalysis A and drafting B together. Review and approval Q follow both. Changed results require extra revision time.')];
      }
    }
  };
  const [title, formula, answer, caveat, details] = calculate();
  return <div className="space-y-3">
    <h3 className="font-semibold text-slate-900">{title}</h3>
    <div className="grid gap-3 sm:grid-cols-3">{controls}</div>
    <div className="rounded-lg bg-[#e8f0fe] p-3">
      <p className="font-mono">{formula}</p>
      <output className="mt-1 block font-medium text-slate-900">{answer}</output>
    </div>
    <p>{caveat}</p>
    {details}
    <button type="button" onClick={() => set({})} className="text-blue-700 underline">{t('重置试算参数', 'Reset inputs')}</button>
  </div>;
}
function Comparison({ stage, before, after, locked, apply, choice }: {
  stage: StageNumber; before: CampaignResult; after: CampaignResult; locked: boolean;
  apply: NonNullable<Props['apply']>; choice: ReturnType<typeof alternatives>[number];
}) {
  const t = useText();
  type Row = [string, (r: CampaignResult) => number | string | null];
  const metrics: Record<StageNumber, Row[]> = {
    1: [
      [t('队列数', 'Cohorts'), r => r.stage1!.cohortsNeeded],
      [t('DLT 或 CRS（%）', 'DLT or CRS (%)'), r => r.stage1!.dltOrCrsRatePct],
      [t('清除率 RSE（%）', 'CL RSE (%)'), r => r.stage1!.clRsePct],
      [t('临床暂停', 'Clinical hold'), r => r.stage1!.clinicalHoldTriggered ? t('是', 'Yes') : t('否', 'No')],
    ],
    2: [
      [t('补充证据', 'Backfill evidence'), r => ({
        STRONG: t('强', 'Strong'), MODERATE: t('中等', 'Moderate'), DEFICIENT: t('不足', 'Deficient'),
      })[r.stage2!.backfillEvidenceStrength]],
      [t('事件未解决', 'Unresolved event'), r => r.stage2!.unmitigatedShockFlag ? t('是', 'Yes') : t('否', 'No')],
    ],
    3: [
      [t('区间覆盖率（%）', 'Coverage (%)'), r => r.stage3!.coveragePct],
      [t('清除率变异（%）', 'CL variability (%)'), r => r.stage3!.omegaClPct],
      [t('目标函数变化量', 'ΔOFV proxy'), r => r.stage3!.deltaOfv],
    ],
    4: [
      [t('暴露偏倚（%）', 'Signed bias (%)'), r => r.stage4!.signedExposureBiasPct],
      [t('η 收缩率（%）', 'η shrinkage (%)'), r => r.stage4!.etaShrinkagePct],
    ],
    5: [
      [t('应答率（%）', 'Response (%)'), r => r.stage5!.selectedArm.efficacyPct],
      [t('3 级毒性（%）', 'Grade 3 toxicity (%)'), r => r.stage5!.selectedArm.grade3ToxPct],
      [t('III 期达标总样本量', 'Phase 3 qualifying N'), r => r.stage5!.selectedArm.recommendedPhase3N ?? t('未达标', 'None')],
    ],
    6: [
      [t('新增上市后要求', 'Added PMRs'), r => r.stage6!.pmrCountAdded],
      [t('豁免被驳回', 'Waiver rejected'), r => r.stage6!.unanchoredWaiverRejected ? t('是', 'Yes') : t('否', 'No')],
    ],
    7: [
      [t('上市后要求变化', 'Change in PMRs'), r => r.stage7!.pmrDelta],
      [t('正确核对的条款数', 'Correct label decisions'), r => r.uspiAudit!.correctCount],
    ],
  };
  const rows: Row[] = [...metrics[stage],
    [t('累计月数', 'Total months'), r => r.hud.months],
    [t('支出（百万美元）', 'Spend (USD million)'), r => r.hud.budget],
    [t('审评信任度', 'Regulatory trust'), r => r.hud.regTrust],
    [t('临床运营信任度', 'Operations trust'), r => r.hud.opsTrust],
    [t('模型可信度', 'Model credibility'), r => r.hud.modelCred],
  ];
  if (locked && before.scorecard) rows.push(
    [t('最终上市后要求数', 'Final PMRs'), r => r.scorecard!.pmrCount],
    [t('总分', 'Final score'), r => r.scorecard!.overallScore],
    [t('审评结局', 'Decision'), r => ({
      FIRST_CYCLE_CLEAN_APPROVAL: t('首轮获批', 'First-cycle approval'),
      APPROVAL_WITH_PMR: t('附上市后要求获批', 'Approval with PMRs'),
      APPROVAL_WITH_LIMITATIONS: t('附限制获批', 'Restricted approval'),
      COMPLETE_RESPONSE_LETTER: t('完整回复函', 'Complete response letter'),
      CLINICAL_HOLD_FAILURE: t('临床暂停', 'Clinical hold'),
    })[r.scorecard!.verdict]],
  );
  const saved = Number((before.hud.months - after.hud.months).toFixed(1));
  return <>
    <p>{choice.field} · {choice.before} → {choice.after}</p>
    <table className="w-full table-fixed text-right text-xs sm:text-sm">
      <thead><tr><th className="w-2/5 text-left">{t('模拟指标', 'Metric')}</th>
        <th>{locked ? t('已锁定', 'Locked') : t('当前草案', 'Draft')}</th><th>{t('对照方案', 'Alternative')}</th></tr></thead>
      <tbody>{rows.map(([title, get]) => {
        const a = get(before);
        const b = get(after);
        return <tr key={title} className="border-t border-slate-200">
          <th scope="row" className="py-1 text-left font-normal">{title}</th>
          <td className="px-1">{a}</td><td className={a !== b ? 'bg-[#e8f0fe] font-bold text-blue-800' : ''}>{b}</td>
        </tr>;
      })}</tbody>
    </table>
    <p role="status" className="font-semibold">{saved === 0 ? t('模拟累计工期相同。', 'Modeled duration is unchanged.')
      : saved > 0 ? t(`对照方案可缩短 ${saved} 个月。`, `The alternative saves ${saved} months in this scenario.`)
        : t(`对照方案会增加 ${-saved} 个月。`, `The alternative adds ${-saved} months in this scenario.`)}</p>
    <p>{locked && before.scorecard
      ? t('沿用相同的种子和其他决策，重新生成后续证据、问询和说明书条款。答复策略固定，面对的问题可能改变。', 'The seed and all other decisions stay fixed. Later evidence, questions and label clauses are regenerated. The same response strategy may face a different question.')
      : t('两列均计算至本阶段结束。数字反映本局规则，不能据此预测真实工期或临床风险。', 'Both columns include this stage. These rules illustrate trade-offs and cannot predict real timelines or clinical risk.')}</p>
    {!locked && <button type="button" data-apply-alternative onClick={() => apply(choice.action)}
      className="rounded-full bg-blue-700 px-4 py-2 font-semibold text-white">
      {t('仅将这一项用于草案', 'Apply this change to the draft')}
    </button>}
  </>;
}

function Experiment({ stage, mode, config, actions, asset, choices, apply }: Omit<Props, 'step'> & {
  stage: StageNumber; mode: 'compare' | 'calculate';
}) {
  const t = useText();
  const language = useLanguage();
  const [applied, setApplied] = useState(false);
  const [id, select] = useState('');
  const locked = actions.find(a => a.stage === stage);
  const current = locked ?? choices?.[stage];
  if (!current) return null;
  if (mode === 'calculate') {
    const run = runCampaign(config, locked ? actions : [...actions, current], language);
    return <Calculator run={run} stage={stage} />;
  }
  const options = alternatives(current, asset, language);
  const choice = options.find(o => o.id === id) ?? options[0];
  const plans = comparePlans(config, actions, current, choice.action, language);
  return <>
    <label className="block min-w-0 font-semibold">{t('只改一项', 'Change one decision')}
      <select value={choice.id} data-compare-choice onChange={e => { setApplied(false); select(e.currentTarget.value); }}
        className="mt-1 block w-full min-w-0 rounded-lg border border-slate-300 bg-white p-2 font-normal">
        {options.map(o => <option value={o.id} key={o.id}>{o.field} · {o.after}</option>)}
      </select>
    </label>
    {applied && !plans.locked && <p role="status" className="font-semibold text-emerald-700">
      {t('已更新下方草案。可继续比较其他选项。', 'Draft updated below. You can compare another option.')}
    </p>}
    <Comparison stage={stage} {...plans} choice={choice} apply={a => {
      apply?.(a);
      select('');
      setApplied(true);
    }} />
  </>;
}

type Mode = 'why' | 'compare' | 'calculate';

export function CampaignGuide(props: Props) {
  const { step, actions } = props;
  const t = useText();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<Mode>(step === 8 ? 'compare' : 'why');
  const [stage, setStage] = useState<StageNumber>(step === 8 ? actions[0].stage : step);
  const names = [t('起始方案', 'Starting strategy'), t('早期证据', 'Early evidence'), 'PopPK',
    t('供应与采样', 'Supply and sampling'), t('剂量选择', 'Dose selection'), t('临床药理', 'Clinical pharmacology'), t('审评答复', 'Review response')];
  const modes: [Mode, string][] = [
    ['why', t('决策依据', 'Rationale')], ['compare', t('比较方案', 'Compare plans')], ['calculate', t('动手试算', 'Try a calculation')],
  ];
  return <details onToggle={e => setOpen(e.currentTarget.open)} data-campaign-guide={step}
    className="min-w-0 rounded-xl border border-slate-200 bg-white text-sm leading-relaxed text-slate-700 [overflow-wrap:anywhere]">
    <summary className="cursor-pointer px-4 py-3 font-semibold text-blue-800">
      {step === 8 ? t('复盘 · 改一项，结局会变吗？', 'Replay · What would change?')
        : t('决策辅助 · 比较与试算', 'Decision guide · Compare plans')}
    </summary>
    {open && <div className="mx-auto max-w-4xl space-y-3 border-t border-slate-100 px-4 py-3">
      <div className="flex flex-wrap gap-2">
        {modes.map(([key, title]) => <button key={key} type="button" data-guide-mode={key}
          aria-pressed={mode === key} onClick={() => setMode(key)}
          className={`rounded-full px-3 py-1.5 text-sm font-medium ${mode === key ? 'bg-blue-700 text-white' : 'bg-slate-100 hover:underline'}`}>
          {title}
        </button>)}
      </div>
      {step === 8 && mode !== 'why' && <label className="block">
        {t('复盘阶段', 'Review stage')}
        <select data-replay-stage value={stage} onChange={e => setStage(Number(e.currentTarget.value) as StageNumber)}
          className="ml-2 max-w-full rounded-lg border border-slate-300 bg-white p-1.5">
          {actions.map(a => <option key={a.stage} value={a.stage}>{a.stage} · {names[a.stage - 1]}</option>)}
        </select>
      </label>}
      {mode === 'why' ? <Rationale step={step} asset={props.asset} /> : <>
        <Experiment key={stage} {...props} stage={stage} mode={mode} />
        <p className="text-xs text-slate-600">{t('试算和比较不计分，也不会修改已锁定的决策。', 'These exercises leave scores and locked decisions unchanged.')}</p>
      </>}
    </div>}
  </details>;
}
