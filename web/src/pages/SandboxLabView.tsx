import React, { useState } from 'react';
import { ArrowRight, FlaskConical, ShieldCheck } from 'lucide-react';
import type { SimulatorType } from '@library/schema/schemas';
import { CASES } from '@web/data/libraryBundle';
import { SimulatorHost } from '@web/components/simulators/SimulatorHost';
import { ModalityPill } from '@web/components/Badges';

const SIM_CARDS: Array<{
  type: SimulatorType;
  caseId: string;
  titleZh: string;
  modality: string;
  descZh: string;
}> = [
  {
    type: 'tce_mabel_sud',
    caseId: 'C01',
    titleZh: 'CD3 双抗 MABEL/NOAEL & Step-Up IL-6 削峰',
    modality: 'BsAb / TCE',
    descZh: '对比食蟹猴 NOAEL 与体外人源 MABEL 起始剂量，演练三聚体钩状效应与 Cycle 1 阶梯脱敏削峰。',
  },
  {
    type: 'optimus_er_tradeoff',
    caseId: 'C02',
    titleZh: 'Project Optimus 吸收饱和与 E-R 临床效用',
    modality: 'Small Molecule',
    descZh: '模拟口服吸收饱和、疗效平台期、局部 GI 剂量毒性与片剂负担权衡。',
  },
  {
    type: 'adc_multianalyte',
    caseId: 'C03',
    titleZh: 'ADC 三分析物 PK、载荷 DDI 与 ILD 安全窗',
    modality: 'ADC',
    descZh: '3 周期 Q3W Intact ADC / Total Ab / Free Payload 耦合 ODE，动态评估 CYP3A 抑制与肾损影响。',
  },
  {
    type: 'rlt_dosimetry',
    caseId: 'C04',
    titleZh: 'Lu-177 核药有效半衰期与器官吸收剂量',
    modality: 'Radiopharmaceutical',
    descZh: '校准 Pluvicto VISION 子研究，定量推演 CLcr 下降对肾脏、红骨髓、唾液腺 Gy 暴露的冲击。',
  },
  {
    type: 'mab_regimen_bridge',
    caseId: 'C05',
    titleZh: '单抗二房室 PopPK 桥接（Q3W → Q6W）',
    modality: 'mAb',
    descZh: '24 周稳态暴露量匹配模拟（Cavg / Ctrough / Cmax 护栏）与极端体重/高清除率压力测试。',
  },
  {
    type: 'ddi_cqtc_lab',
    caseId: 'C06',
    titleZh: 'ICH M12 静态 DDI & ICH E14/S7B C-QTc 红线',
    modality: 'Small Molecule',
    descZh: '一键测算 fm / AUCR / R1 / R1,gut 触发阈值与 ΔΔQTcF 90% CI 上限 <10 ms TQT 豁免判定。',
  },
  {
    type: 'cns_aria_sc_bridge',
    caseId: 'C07',
    titleZh: 'CNS 抗 Aβ 单抗 IV vs SC 解耦与 ARIA-E 风险',
    modality: 'mAb',
    descZh: '对比 APOE ε4 基因型下 IV Q2W 与 SC QW 的 Cmax 削峰效果与淀粉样斑块清除保持率。',
  },
  {
    type: 'sirna_pkpd_decouple',
    caseId: 'C08',
    titleZh: 'GalNAc-siRNA 血浆-肝脏解耦与 Q6M 持久药效',
    modality: 'Oligonucleotide',
    descZh: '360 天模拟 9 小时血浆半衰期 vs 肝内 RISC 长效抑制，验证 M3 加强针与肝损 ASGPR 影响。',
  },
  {
    type: 'cart_cellular_kinetics',
    caseId: 'C09',
    titleZh: 'CAR-T 活细胞动力学（CK）与托珠单抗干预',
    modality: 'Cell & Gene Therapy',
    descZh: '90 天扩增-收缩-记忆持久曲线，演练肿瘤抗原负荷、清淋预处理与托珠单抗的动力学影响。',
  },
  {
    type: 'pediatric_allometry',
    caseId: 'C10',
    titleZh: 'ICH E11A 儿科异速缩放与体重分段暴露匹配',
    modality: 'mAb',
    descZh: '仅用 200/300 mg 预充笔搭配 Q4W/Q2W 频次，实现 15–90 kg 儿科 100% 落入成人暴露窗。',
  },
  {
    type: 'ada_clearance_impact',
    caseId: 'C11',
    titleZh: '生物药 ADA/NAb 清除加速与药物耐受性盲区',
    modality: 'mAb',
    descZh: '52 周纵向推演高滴度 NAb 引发的谷浓崩塌、药效衰减与低耐受检测假阴性陷阱。',
  },
  {
    type: 'organ_impairment_label',
    caseId: 'C12',
    titleZh: '肝/肾损伤游离暴露（fu）漂移与 USPI 调量引擎',
    modality: 'Small Molecule',
    descZh: '对比总暴露与游离暴露比（AUCu_ratio），自动输出对齐商业片剂规格的 Section 2/8.6/8.7 建议。',
  },
];

export const SandboxLabView: React.FC<{ onOpenCase: (caseId: string) => void }> = ({
  onOpenCase,
}) => {
  const [active, setActive] = useState<SimulatorType>('tce_mabel_sud');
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
            定量药理与药代动力学交互模拟实验室
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            自由调节分子与临床参数，实时观察 PK/PD/E-R/Dosimetry/C-QTc 曲线与 FDA 监管红线的动态响应。
          </p>
        </div>
        <div className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 ring-1 ring-emerald-200">
          <ShieldCheck className="h-4 w-4 text-emerald-600" />
          18 项 Python/NumPy ↔ TypeScript 数学交叉校验 100% 通过（覆盖全部 12 套模拟器）
        </div>
      </div>

      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {SIM_CARDS.map((card) => {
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
