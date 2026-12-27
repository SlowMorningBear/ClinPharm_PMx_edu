import React, { useMemo, useState } from 'react';
import { ArrowRight, FlaskConical, ShieldCheck } from 'lucide-react';
import type { SimulatorType } from '@library/schema/schemas';
import { CASES } from '@web/data/libraryBundle';
import { SimulatorHost } from '@web/components/simulators/SimulatorHost';
import { ModalityPill } from '@web/components/Badges';

type SimCategory = 'ALL' | 'FIH_NOVEL' | 'DOSE_BRIDGE' | 'SAFETY_LABEL';

const SIM_CARDS: Array<{
  type: SimulatorType;
  caseId: string;
  category: Exclude<SimCategory, 'ALL'>;
  titleZh: string;
  modality: string;
  descZh: string;
}> = [
  {
    type: 'tce_mabel_sud',
    caseId: 'C01',
    category: 'FIH_NOVEL',
    titleZh: 'CD3 双抗 MABEL/NOAEL & Step-Up IL-6 削峰',
    modality: 'BsAb / TCE',
    descZh: '对比食蟹猴 NOAEL 与体外人源 MABEL 起始剂量，演练三聚体钩状效应与 Cycle 1 阶梯脱敏削峰。',
  },
  {
    type: 'protac_degrader_pkpd',
    caseId: 'C13',
    category: 'FIH_NOVEL',
    titleZh: 'PROTAC 催化三元钩状效应与靶蛋白周转 PK/PD',
    modality: 'Small Molecule',
    descZh: '模拟 7 天 QD 口服 PROTAC 高浓度自抑制钩状区与慢靶蛋白再合成（T1/2,syn）解耦动力学。',
  },
  {
    type: 'alpha_tat_recoil',
    caseId: 'C14',
    category: 'FIH_NOVEL',
    titleZh: 'Ac-225 靶向 α 核药 RBE=5 与反冲子体肾脏剂量学',
    modality: 'Radiopharmaceutical',
    descZh: '定量拆分母核与游离反冲子体（Fr-221/Bi-213）肾脏等效剂量（Sv_RBE5）与重度口干风险。',
  },
  {
    type: 'cart_cellular_kinetics',
    caseId: 'C09',
    category: 'FIH_NOVEL',
    titleZh: 'CAR-T 活细胞动力学（CK）与托珠单抗干预',
    modality: 'Cell & Gene Therapy',
    descZh: '90 天扩增-收缩-记忆持久曲线，演练肿瘤抗原负荷、清淋预处理与托珠单抗的动力学影响。',
  },
  {
    type: 'sirna_pkpd_decouple',
    caseId: 'C08',
    category: 'FIH_NOVEL',
    titleZh: 'GalNAc-siRNA 血浆-肝脏解耦与 Q6M 持久药效',
    modality: 'Oligonucleotide',
    descZh: '360 天模拟 9 小时血浆半衰期 vs 肝内 RISC 长效抑制，验证 M3 加强针与肝损 ASGPR 影响。',
  },
  {
    type: 'optimus_er_tradeoff',
    caseId: 'C02',
    category: 'DOSE_BRIDGE',
    titleZh: 'Project Optimus 吸收饱和与 E-R 临床效用',
    modality: 'Small Molecule',
    descZh: '模拟口服吸收饱和、疗效平台期、局部 GI 剂量毒性与片剂负担权衡（同步支撑 C16 ODAC 案例）。',
  },
  {
    type: 'food_formulation_rba',
    caseId: 'C17',
    category: 'DOSE_BRIDGE',
    titleZh: '食物效应（低/高脂）与 FFP→商业片 rBA 治疗窗桥接',
    modality: 'Small Molecule',
    descZh: '联合测算剂型相对生物利用度与食物放大倍数，精准决策强制空腹（Zytiga）或降剂随餐（Venclexta）。',
  },
  {
    type: 'sc_rhuph20_ni_bridge',
    caseId: 'C15',
    category: 'DOSE_BRIDGE',
    titleZh: '肿瘤单抗 rHuPH20 皮下桥接双主要 PK 非劣效（≥0.80）',
    modality: 'mAb',
    descZh: '对标 Opdivo Qvantig / Tecentriq Hybreza，评估 SC 剂量、F_sc 与样本量对 90% CI 下限影响。',
  },
  {
    type: 'mab_regimen_bridge',
    caseId: 'C05',
    category: 'DOSE_BRIDGE',
    titleZh: '单抗二房室 PopPK 桥接（Q3W → Q6W）',
    modality: 'mAb',
    descZh: '24 周稳态暴露量匹配模拟（Cavg / Ctrough / Cmax 护栏）与极端体重/高清除率压力测试。',
  },
  {
    type: 'pediatric_allometry',
    caseId: 'C10',
    category: 'DOSE_BRIDGE',
    titleZh: 'ICH E11A 儿科异速缩放与体重分段暴露匹配',
    modality: 'mAb',
    descZh: '仅用 200/300 mg 预充笔搭配 Q4W/Q2W 频次，实现 15–90 kg 儿科 100% 落入成人暴露窗。',
  },
  {
    type: 'adc_multianalyte',
    caseId: 'C03',
    category: 'SAFETY_LABEL',
    titleZh: 'ADC 三分析物 PK、载荷 DDI/UGT1A1 与 ILD 安全窗',
    modality: 'ADC',
    descZh: '3 周期 Q3W Intact ADC / Total Ab / Free Payload 耦合 ODE，评估 CYP3A/UGT1A1 与肾损冲击。',
  },
  {
    type: 'rlt_dosimetry',
    caseId: 'C04',
    category: 'SAFETY_LABEL',
    titleZh: 'Lu-177 核药有效半衰期与器官吸收剂量',
    modality: 'Radiopharmaceutical',
    descZh: '校准 Pluvicto VISION 子研究，定量推演 CLcr 下降对肾脏、红骨髓、唾液腺 Gy 暴露的冲击。',
  },
  {
    type: 'ddi_cqtc_lab',
    caseId: 'C06',
    category: 'SAFETY_LABEL',
    titleZh: 'ICH M12 静态 DDI & ICH E14/S7B C-QTc 红线',
    modality: 'Small Molecule',
    descZh: '一键测算 fm / AUCR / R1 / R1,gut 触发阈值与 ΔΔQTcF 90% CI 上限 <10 ms TQT 豁免判定。',
  },
  {
    type: 'cns_aria_sc_bridge',
    caseId: 'C07',
    category: 'SAFETY_LABEL',
    titleZh: 'CNS 抗 Aβ 单抗 IV vs SC 解耦与 ARIA-E 风险',
    modality: 'mAb',
    descZh: '对比 APOE ε4 基因型下 IV Q2W 与 SC QW 的 Cmax 削峰效果与淀粉样斑块清除保持率。',
  },
  {
    type: 'ada_clearance_impact',
    caseId: 'C11',
    category: 'SAFETY_LABEL',
    titleZh: '生物药 ADA/NAb 清除加速与药物耐受性盲区',
    modality: 'mAb',
    descZh: '52 周纵向推演高滴度 NAb 引发的谷浓崩塌、药效衰减与低耐受检测假阴性陷阱。',
  },
  {
    type: 'organ_impairment_label',
    caseId: 'C12',
    category: 'SAFETY_LABEL',
    titleZh: '肝/肾损伤游离暴露（fu）漂移与 USPI 调量引擎',
    modality: 'Small Molecule',
    descZh: '对比总暴露与游离暴露比（AUCu_ratio），自动输出对齐商业片剂规格的 Section 2/8.6/8.7 建议。',
  },
];

const CATEGORIES: Array<{ id: SimCategory; label: string }> = [
  { id: 'ALL', label: '全部模拟器 (16)' },
  { id: 'FIH_NOVEL', label: 'FIH 与前沿新模态 (5)' },
  { id: 'DOSE_BRIDGE', label: '剂量优化、制剂与桥接 (5)' },
  { id: 'SAFETY_LABEL', label: '安全窗、DDI、ADA 与标签 (6)' },
];

export const SandboxLabView: React.FC<{ onOpenCase: (caseId: string) => void }> = ({
  onOpenCase,
}) => {
  const [cat, setCat] = useState<SimCategory>('ALL');
  const [active, setActive] = useState<SimulatorType>('protac_degrader_pkpd');

  const visibleCards = useMemo(
    () => (cat === 'ALL' ? SIM_CARDS : SIM_CARDS.filter((s) => s.category === cat)),
    [cat]
  );

  const current = SIM_CARDS.find((s) => s.type === active) ?? SIM_CARDS[0];
  const linkedCase = CASES.find((c) => c.id === current.caseId);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-pharma-700">
            <FlaskConical className="h-4 w-4" />
            Quantitative Pharmacology Interactive Sandbox
          </div>
          <h1 className="mt-1 text-xl font-bold text-slate-900">
            定量药理与药代动力学交互模拟实验室（16 套引擎）
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            按专题筛选并自由调节分子与临床参数，实时观察 PK/PD/E-R/Dosimetry/rBA/SC NI 曲线与 FDA 监管红线的动态响应。
          </p>
        </div>
        <div className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 ring-1 ring-emerald-200">
          <ShieldCheck className="h-4 w-4 text-emerald-600" />
          22 项 Python ↔ TypeScript 数学交叉校验 100% 通过（覆盖全部 16 套引擎）
        </div>
      </div>

      {/* Category Filter Bar */}
      <div className="flex flex-wrap items-center gap-2">
        {CATEGORIES.map((c) => (
          <button
            key={c.id}
            onClick={() => setCat(c.id)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              cat === c.id
                ? 'bg-pharma-700 text-white shadow-sm'
                : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        {visibleCards.map((card) => {
          const isSel = card.type === active;
          return (
            <button
              key={card.type}
              onClick={() => setActive(card.type)}
              className={`rounded-xl border p-3.5 text-left transition ${
                isSel
                  ? 'border-pharma-600 bg-pharma-50/70 ring-2 ring-pharma-500/20'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-bold text-pharma-700">
                  {card.caseId}
                </span>
                <ModalityPill modality={card.modality} />
              </div>
              <div className="mt-1.5 text-xs font-bold text-slate-900">{card.titleZh}</div>
              <p className="mt-1 line-clamp-2 text-[11px] text-slate-500">{card.descZh}</p>
            </button>
          );
        })}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-slate-900">{current.titleZh}</h2>
          {linkedCase && (
            <button
              onClick={() => onOpenCase(linkedCase.id)}
              className="inline-flex items-center gap-1 rounded-lg bg-pharma-50 px-3 py-1.5 text-xs font-semibold text-pharma-700 ring-1 ring-pharma-200 hover:bg-pharma-100"
            >
              进入完整实战案例 {linkedCase.id}
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        <SimulatorHost type={active} />
      </div>
    </div>
  );
};
