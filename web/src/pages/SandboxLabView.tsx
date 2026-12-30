import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Check, FlaskConical, Link2, Wrench } from 'lucide-react';
import type { SimulatorType } from '@library/schema/schemas';
import { CASE_SUMMARIES, LIBRARY_COUNTS } from '@web/data/libraryMeta';
import { SimulatorHost } from '@web/components/simulators/SimulatorHost';
import { PmxClinicWorkbench } from '@web/components/PmxClinicWorkbench';
import { useModeTabs } from '@web/components/useModeTabs';
import { ModalityPill } from '@web/components/Badges';
import { buildAbsoluteShareUrl } from '@web/utils/hashRouter';

type SimCategory = 'ALL' | 'FIH_NOVEL' | 'ONC_DOSE' | 'BRIDGE_BIOPHARM' | 'SAFETY_IMMUNO' | 'CNS_ID_CRAFT';

const SIM_CARDS: Array<{
  type: SimulatorType;
  caseId: string;
  category: Exclude<SimCategory, 'ALL'>;
  titleZh: string;
  modality: string;
  descZh: string;
}> = [
  // FIH & Frontier
  { type: 'tce_mabel_sud', caseId: 'C01', category: 'FIH_NOVEL', titleZh: 'CD3 双抗 MABEL/NOAEL & Step-Up IL-6 削峰', modality: 'BsAb / TCE', descZh: '对比食蟹猴 NOAEL 与体外人源 MABEL 起始剂量，演练三聚体钩状与 Cycle 1 阶梯脱敏。' },
  { type: 'protac_degrader_pkpd', caseId: 'C13', category: 'FIH_NOVEL', titleZh: 'PROTAC 催化三元钩状效应与靶蛋白周转', modality: 'Small Molecule', descZh: '7 天 QD 催化降解模型：高剂量钩状自抑制区与慢靶蛋白再合成解耦。' },
  { type: 'alpha_tat_recoil', caseId: 'C14', category: 'FIH_NOVEL', titleZh: 'Ac-225 靶向 α 核药 RBE=5 与反冲子体剂量学', modality: 'Radiopharmaceutical', descZh: '定量拆分母核与游离反冲子体（Fr-221/Bi-213）肾脏等效剂量与重度口干风险。' },
  { type: 'cart_cellular_kinetics', caseId: 'C09', category: 'FIH_NOVEL', titleZh: 'CAR-T 活细胞动力学（CK）与托珠单抗干预', modality: 'Cell & Gene Therapy', descZh: '90 天扩增-收缩-记忆持久曲线，演练肿瘤抗原负荷、清淋与托珠单抗影响。' },
  { type: 'sirna_pkpd_decouple', caseId: 'C08', category: 'FIH_NOVEL', titleZh: 'GalNAc-siRNA 血浆-肝脏解耦与 Q6M 耐久', modality: 'Oligonucleotide', descZh: '360 天模拟 9 小时血浆清零 vs 肝内 RISC 半年长效抑制与 M3 负荷针。' },
  // Oncology & Dose Opt
  { type: 'optimus_er_tradeoff', caseId: 'C02', category: 'ONC_DOSE', titleZh: 'Project Optimus 吸收饱和与 E-R 临床效用', modality: 'Small Molecule', descZh: '模拟口服吸收饱和、疗效平台期、累积毒性与片剂负担权衡（含 C16/C27）。' },
  { type: 'tgi_os_joint', caseId: 'C25', category: 'ONC_DOSE', titleZh: 'Claret/Bruno 肿瘤生长抑制-总生存（TGI-OS）', modality: 'mAb', descZh: '36 周肿瘤负荷动态与 Week 8 TSR 预测 III 期 OS 风险比（HR），指导 Go/No-Go。' },
  { type: 'covalent_to_turnover', caseId: 'C26', category: 'ONC_DOSE', titleZh: '不可逆共价抑制剂靶点占有率与周转解耦', modality: 'Small Molecule', descZh: '3 小时超短血浆半衰期 vs 24h 谷值 >85% 共价占据（BTK/KRAS/TYK2/Mavacamten）。' },
  { type: 'tmdd_qss_sink', caseId: 'C28', category: 'ONC_DOSE', titleZh: 'TMDD 准稳态（QSS）非线性清除与抗原沉没', modality: 'mAb', descZh: '量化高肿瘤负荷抗原沉没对低剂量谷浓的吞噬与高负荷剂量饱和效应。' },
  // Bridging & Biopharmaceutics
  { type: 'food_formulation_rba', caseId: 'C17', category: 'BRIDGE_BIOPHARM', titleZh: '食物效应（低/高脂）与 FFP→商业片 rBA 桥接', modality: 'Small Molecule', descZh: '联合测算剂型相对生物利用度与餐食放大，决策空腹（Zytiga）或降剂随餐（Venclexta）。' },
  { type: 'sc_rhuph20_ni_bridge', caseId: 'C15', category: 'BRIDGE_BIOPHARM', titleZh: 'rHuPH20 皮下与生物类似药 PK 非劣效（≥0.80）', modality: 'mAb', descZh: '对标 CheckMate-67T / IMscin001，评估剂量、F_sc、CV% 与样本量对 90% CI 下限影响。' },
  { type: 'mab_regimen_bridge', caseId: 'C05', category: 'BRIDGE_BIOPHARM', titleZh: '单抗二房室 PopPK 改频桥接（Q3W → Q6W）', modality: 'mAb', descZh: '24 周稳态暴露量匹配模拟（Cavg / Ctrough / Cmax 护栏）与极端体重压力测试。' },
  { type: 'pediatric_allometry', caseId: 'C10', category: 'BRIDGE_BIOPHARM', titleZh: 'ICH E11A 儿科异速缩放与体重分段暴露匹配', modality: 'mAb', descZh: '仅用 200/300 mg 规格搭配 Q4W/Q2W，实现 15–90 kg 儿科 100% 落入成人暴露窗。' },
  { type: 'lai_flipflop_tail', caseId: 'C21', category: 'BRIDGE_BIOPHARM', titleZh: '长效注射剂 Flip-Flop 动力学与耐药长尾窗', modality: 'Small Molecule', descZh: '模拟 Cabenuva/Sunlenca 储库吸收限速半衰期与停药后数月亚治疗耐药长尾。' },
  // Safety, DDI & Immunology
  { type: 'adc_multianalyte', caseId: 'C03', category: 'SAFETY_IMMUNO', titleZh: 'ADC 三分析物 PK、载荷 DDI/UGT1A1 与 ILD 窗', modality: 'ADC', descZh: '3 周期 Q3W Intact ADC / Total Ab / Free Payload 耦合 ODE 与载荷清除影响。' },
  { type: 'rlt_dosimetry', caseId: 'C04', category: 'SAFETY_IMMUNO', titleZh: 'Lu-177 核药有效半衰期与器官吸收剂量', modality: 'Radiopharmaceutical', descZh: '校准 Pluvicto VISION，定量推演 CLcr 下降对肾脏、红骨髓、唾液腺 Gy 冲击。' },
  { type: 'ddi_cqtc_lab', caseId: 'C06', category: 'SAFETY_IMMUNO', titleZh: 'ICH M12 静态 DDI & ICH E14/S7B C-QTc 红线', modality: 'Small Molecule', descZh: '一键测算 fm / AUCR / R1 / R1,gut 触发阈值与 ΔΔQTcF 90% CI <10 ms 豁免判定。' },
  { type: 'organ_impairment_label', caseId: 'C12', category: 'SAFETY_IMMUNO', titleZh: '肝/肾损伤游离暴露（fu）漂移与 USPI 调量引擎', modality: 'Small Molecule', descZh: '对比总暴露与游离暴露比（AUCu_ratio），自动输出匹配商业规格的 Section 2/8.6/8.7 建议。' },
  { type: 'ada_clearance_impact', caseId: 'C11', category: 'SAFETY_IMMUNO', titleZh: '生物药 ADA/NAb 清除加速与药物耐受性盲区', modality: 'mAb', descZh: '52 周纵向推演高滴度 NAb 引发的谷浓崩塌、药效衰减与低耐受假阴性陷阱。' },
  { type: 'fcrn_igg_qsp', caseId: 'C37', category: 'SAFETY_IMMUNO', titleZh: 'FcRn 拮抗剂内源性 IgG 清除 QSP 模型', modality: 'mAb', descZh: '对比周期性 4QW vs 持续 Q2W 方案对致病性 IgG 深度压制（~65%）与谷值反弹。' },
  // CNS, Infectious Disease & PMx Craft
  { type: 'cns_aria_sc_bridge', caseId: 'C07', category: 'CNS_ID_CRAFT', titleZh: 'CNS 抗 Aβ 单抗 IV vs SC 解耦与 ARIA-E 风险', modality: 'mAb', descZh: '对比 APOE ε4 基因型下 IV Q2W 与 SC QW 的 Cmax 削峰与淀粉样斑块清除。' },
  { type: 'cns_bbb_pet_ro', caseId: 'C46', category: 'CNS_ID_CRAFT', titleZh: 'CNS 血脑屏障 Kp,uu 外排与 PET 受体占有率', modality: 'Small Molecule', descZh: '揭露 P-gp 外排下用 CSF 替代脑组织游离浓度严重高估 PET RO 的经典陷阱。' },
  { type: 'antimicrobial_pta', caseId: 'C19', category: 'CNS_ID_CRAFT', titleZh: '抗感染蒙特卡洛 %fT>MIC 达标概率与 ICU ARC', modality: 'Small Molecule', descZh: '对比 0.5h 静滴 vs 3h 延长输注在重症 ICU 肾功能亢进（CLcr >150）中的 PTA 挽救。' },
  { type: 'blq_m3_tvc_bias', caseId: 'C49', category: 'CNS_ID_CRAFT', titleZh: '高 BLQ M1 vs M3 偏倚与免疫治疗时变 CL 混杂', modality: 'Small Molecule', descZh: '定量对比 M1 丢弃 BLQ 引发的半衰期高估与校正基线恶病质 CL 后消除假性 OS 斜率。' },
  { type: 'mbma_benchmark_pos', caseId: 'C55', category: 'CNS_ID_CRAFT', titleZh: 'MBMA 竞品对标、TPP 差异化与 Phase 3 PoS', modality: 'Small Molecule', descZh: '纵向模型荟萃分析整合异质性 τ 与抽样方差，定量预测 Phase 3 击败标杆 SOC/TPP 概率。' },
  { type: 'friberg_myelosuppression', caseId: 'C56', category: 'ONC_DOSE', titleZh: 'Friberg 5 室半机理骨髓抑制 PK/PD 与间隔优化', modality: 'Small Molecule', descZh: 'RK4 实时求解 Prol→Tr1-3→Circ 反馈链，对比 Q14D/Q21D/Q28D 的 ANC 谷值与 Grade 4 风险。' },
  { type: 'doptimal_fim_design', caseId: 'C57', category: 'CNS_ID_CRAFT', titleZh: 'D-Optimal Fisher 信息矩阵（PopED/PFIM）采血优化', modality: 'Small Molecule', descZh: '精确求逆 3×3 FIM 矩阵，对比 Naive 3 点 vs D-Optimal 4 点 vs 10 点密集的 CL/V/Ka RSE%。' },
  { type: 'disease_prog_rtte', caseId: 'C58', category: 'CNS_ID_CRAFT', titleZh: '纵向疾病进展（延迟启动）与 RTTE 重复事件风险', modality: 'mAb', descZh: '直观拆解“疾病修饰斜率”与“对症偏移”在 M12 延迟启动后的收敛差异及 RTTE 风险比。' },
  { type: 'poppk_gof_diagnostics', caseId: 'C61', category: 'CNS_ID_CRAFT', titleZh: 'PopPK 结构诊断排错实验室（GOF / $MIX / FFEM 森林图）', modality: 'Small Molecule', descZh: '亲手排查 1-CMT 微笑曲线、加和残差喇叭口、双峰 η_CL ($MIX) 并对比 SCM vs FFEM 临床相关区间。' },
  { type: 'pbpk_tdi_autoinduction', caseId: 'C62', category: 'SAFETY_IMMUNO', titleZh: '肝肠动态 PBPK：CYP3A4 时间依赖灭活（TDI）与自诱导洗脱', modality: 'Small Molecule', descZh: '24 天耦合 RK4 ODE 求解肝/肠 CYP3A4 酶周转、TDI 停药 72h 残余抑制与先抑后诱净效应。' },
  { type: 'joint_biomarker_survival', caseId: 'C63', category: 'ONC_DOSE', titleZh: '纵横联合模型（M-蛋白 → OS）与永生时间偏倚破局', modality: 'mAb', descZh: '同步拟合纵向 M-蛋白轨迹与总生存风险，直观暴露朴素应答者分析的永生时间偏倚夸大。' },
  { type: 'local_pbbm_ivpt', caseId: 'C64', category: 'BRIDGE_BIOPHARM', titleZh: '局部皮肤 PBPK 与离体透皮（IVPT）虚拟生物等效（VBE）', modality: 'Small Molecule', descZh: '对标 FDA GDUFA 双氯芬酸凝胶先例，测算 Q3 黏度/活度与供体变异对真皮层 AUC 90% CI 影响。' },
  { type: 'mcp_mod_dose_finding', caseId: 'C65', category: 'CNS_ID_CRAFT', titleZh: 'MCP-Mod Phase 2 设计情景', modality: 'Small Molecule', descZh: '从假设均值比较五臂对比信号，观察候选形状和网格剂量对结果的影响。' },
  { type: 'neonatal_ontogeny_pbpk', caseId: 'C66', category: 'BRIDGE_BIOPHARM', titleZh: '新生儿与婴幼儿发育成熟度（Rhodin GFR + CYP3A4）定标', modality: 'Small Molecule', descZh: '对比朴素 WT^0.75 与 PMA 成熟度模型，防止早产儿 2.5–4.5× 清除率高估引发中毒。' },
  { type: 'vaccine_immune_persistence', caseId: 'C67', category: 'SAFETY_IMMUNO', titleZh: '疫苗体液免疫衰减（SLPC/LLPC）与 Khoury CoP 加强针优化', modality: 'mAb', descZh: '模拟短/长寿浆细胞双指数衰减、变异株逃逸折损与防症状/防重症双阈值分化规律。' },
  { type: 'pulmonary_oip_pbbm', caseId: 'C68', category: 'BRIDGE_BIOPHARM', titleZh: '经口吸入（OIP/DPI）区域肺部沉积、MCC 与活性炭阻断 PBBM', modality: 'Small Molecule', descZh: '6 室耦合 RK4 模拟 MMAD/PIFR 区域沉积、肺泡 vs 气道 MCC 溶出竞争与 Charcoal-Block 血浆 PK。' },
  { type: 'fih_starting_dose_translator', caseId: 'C69', category: 'FIH_NOVEL', titleZh: 'FIH 起始剂量三角互证（FDA 2005 NOAEL / ICH S9 / EMA MABEL）', modality: 'Small Molecule', descZh: '同屏对比 HED/NOAEL MRSD、肿瘤 1/10 STD10 或 1/6 HNSTD 与高敏靶点药理 MABEL 起始剂量。' },
  { type: 'human_pk_ivive_allometry', caseId: 'C70', category: 'FIH_NOVEL', titleZh: '临床前→人 PK 预测（Mahmood 指数法则 / 食蟹猴 fu / 肝细胞 IVIVE-AO）', modality: 'Small Molecule', descZh: '识别 b>1.0 垂直异速偏移（MLP/脑重校正）与非 CYP 醛氧化酶（AO）导致的人清除率低估陷阱。' },
  { type: 'fih_sad_mad_escalation', caseId: 'C74', category: 'FIH_NOVEL', titleZh: 'FIH SAD/MAD 剂量爬坡、幂模型非线性（β）与 EMA 暴露封顶红线', modality: 'Small Molecule', descZh: '演练改良斐波那契/2×/ATD-BOIN 爬坡、超比例非线性暴增（BIA 10-2474 警示）与稳态蓄积 R_ac。' },
  { type: 'fih_safety_margin_mist', caseId: 'C75', category: 'FIH_NOVEL', titleZh: 'Pre-IND hERG 安全边际（Redfern 30×）、种属 fu 漂移与 FDA MIST 核查', modality: 'Small Molecule', descZh: '实时校验游离 Cmax,u hERG 边际、人/动物蛋白结合漂移及 10% 人独有代谢物 MIST 独立毒理门槛。' },
];

const CATEGORIES: Array<{ id: SimCategory; label: string }> = [
  { id: 'ALL', label: '全部模拟器 (' + SIM_CARDS.length + ')' },
  { id: 'FIH_NOVEL', label: 'Pre-IND / FIH 与前沿模态 (9)' },
  { id: 'ONC_DOSE', label: '肿瘤剂量/Friberg/联合OS (6)' },
  { id: 'BRIDGE_BIOPHARM', label: '桥接、发育、吸入与局部 VBE (8)' },
  { id: 'SAFETY_IMMUNO', label: 'DDI/TDI-PBPK、安全与疫苗免疫 (8)' },
  { id: 'CNS_ID_CRAFT', label: 'MCP-Mod、GOF/FFEM、MBMA 与核心 PMx (9)' },
];

export const SandboxLabView: React.FC<{
  initialSimulator?: SimulatorType;
  initialMode?: 'SIMULATORS' | 'PMX_CLINIC';
  completedClinicIds?: string[];
  onSelectSimulator?: (sim: SimulatorType) => void;
  onModeChange?: (mode: 'SIMULATORS' | 'PMX_CLINIC', simulator: SimulatorType) => void;
  onCompleteClinicLab?: (labId: string) => void;
  onOpenCase: (caseId: string) => void;
}> = ({
  initialSimulator,
  initialMode = 'SIMULATORS',
  completedClinicIds = [],
  onSelectSimulator,
  onModeChange,
  onCompleteClinicLab,
  onOpenCase,
}) => {
  const [labMode, setLabMode] = useState<'SIMULATORS' | 'PMX_CLINIC'>(initialMode);
  const [cat, setCat] = useState<SimCategory>('ALL');
  const [active, setActive] = useState<SimulatorType>(initialSimulator ?? 'fih_starting_dose_translator');
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    setLabMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    if (initialMode === 'SIMULATORS') setActive(initialSimulator ?? 'fih_starting_dose_translator');
  }, [initialMode, initialSimulator]);

  const handleModeSwitch = (nextMode: 'SIMULATORS' | 'PMX_CLINIC') => {
    setLabMode(nextMode);
    onModeChange?.(nextMode, active);
  };
  const { tabProps, panelProps } = useModeTabs(['SIMULATORS', 'PMX_CLINIC'], labMode, handleModeSwitch);

  const picker = React.useRef<HTMLDetailsElement>(null);
  const handleChoose = (sim: SimulatorType) => {
    if (picker.current) {
      picker.current.open = false;
      const summary = picker.current.querySelector('summary');
      summary?.focus({ preventScroll: true });
      summary?.scrollIntoView({ block: 'start' });
    }
    setActive(sim);
    onSelectSimulator?.(sim);
  };

  const visibleCards = useMemo(
    () => (cat === 'ALL' ? SIM_CARDS : SIM_CARDS.filter((s) => s.category === cat)),
    [cat]
  );

  const current = SIM_CARDS.find((s) => s.type === active) ?? SIM_CARDS[0];
  const linkedCase = CASE_SUMMARIES.find((c) => c.id === current.caseId);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#dadce0] bg-white p-3 sm:p-5">
        <div>
          <h1 className="text-xl font-semibold">定量实验室</h1>
          <p className="mt-1 text-xs text-[#5f6368]">
            {labMode === 'SIMULATORS'
              ? '选择模型，调整一个参数，观察结果如何变化。'
              : '先选质检或日志排错，再选一份模拟记录，判断如何处置。'}
          </p>
        </div>
        <div className="grid w-full grid-cols-2 rounded-full bg-[#f0f4f9] p-1 sm:w-auto" role="tablist" aria-label="Sandbox Mode">
          <button
            type="button"
            {...tabProps('SIMULATORS')}
            className={`inline-flex min-h-11 items-center justify-center gap-1 rounded-full px-1 text-xs font-medium transition sm:px-4 ${
              labMode === 'SIMULATORS'
                ? 'bg-[#1a73e8] text-white shadow-sm'
                : 'text-[#444746] hover:text-[#1f1f1f]'
            }`}
          >
            <FlaskConical className="h-3.5 w-3.5" />
            模拟器 ({LIBRARY_COUNTS.simulators})
          </button>
          <button
            type="button"
            {...tabProps('PMX_CLINIC')}
            className={`inline-flex min-h-11 items-center justify-center gap-1 rounded-full px-1 text-xs font-medium transition sm:px-4 ${
              labMode === 'PMX_CLINIC'
                ? 'bg-[#1a73e8] text-white shadow-sm'
                : 'text-[#444746] hover:text-[#1f1f1f]'
            }`}
          >
            <Wrench className="h-3.5 w-3.5" />
            排错工坊 ({completedClinicIds.length}/{LIBRARY_COUNTS.clinic})
          </button>
        </div>
      </div>

      <div {...panelProps('PMX_CLINIC')}>
        {labMode === 'PMX_CLINIC' && (
          <PmxClinicWorkbench
            completedClinicIds={completedClinicIds}
            onCompleteLab={onCompleteClinicLab}
          />
        )}
      </div>
      <div {...panelProps('SIMULATORS')} className="space-y-6">
      {labMode === 'SIMULATORS' && (
        <>

      <details ref={picker} className="space-y-3 rounded-2xl border border-[#dadce0] bg-white p-3 sm:p-4">
        <summary className="cursor-pointer scroll-mt-24 py-1.5 text-sm font-semibold text-[#0b57d0]">
          切换模拟器 · {LIBRARY_COUNTS.simulators} 个模型
        </summary>
        <div className="flex flex-wrap items-center gap-2">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              aria-pressed={cat === c.id}
              onClick={() => setCat(c.id)}
              className={`rounded-full px-4 py-1.5 text-xs font-medium transition ${
                cat === c.id
                  ? 'bg-[#d3e3fd] text-[#041e49]'
                  : 'border border-[#dadce0] bg-white text-[#444746] hover:bg-[#f0f4f9]'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {visibleCards.map((card) => {
            const isSel = card.type === active;
            return (
              <button
                key={card.type}
                aria-pressed={isSel}
                onClick={() => handleChoose(card.type)}
                className={`rounded-2xl border p-4 text-left transition ${
                  isSel
                    ? 'border-[#1a73e8] bg-[#e8f0fe]/60 shadow-sm'
                    : 'border-[#dadce0] bg-white hover:border-[#a8c7fa] hover:shadow-m3-1'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-semibold text-[#1967d2]">
                    {card.caseId}
                  </span>
                  <ModalityPill modality={card.modality} />
                </div>
                <div className="mt-2 text-xs font-semibold text-[#1f1f1f]">{card.titleZh}</div>
                <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-[#5f6368]">{card.descZh}</p>
              </button>
            );
          })}
        </div>
      </details>
      <div className="rounded-2xl border border-[#dadce0] bg-white p-3 sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-base font-semibold text-[#1f1f1f]">{current.titleZh}</h2>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(
                  buildAbsoluteShareUrl({ tab: 'sandbox', simulator: active })
                );
                setCopiedLink(true);
                setTimeout(() => setCopiedLink(false), 1800);
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#dadce0] bg-white px-3.5 py-1.5 text-xs font-medium text-[#444746] transition hover:bg-[#f0f4f9]"
            >
              {copiedLink ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#137333]" />
                  已复制引擎链接
                </>
              ) : (
                <>
                  <Link2 className="h-3.5 w-3.5" />
                  复制直达链接
                </>
              )}
            </button>
            {linkedCase && (
              <button
                onClick={() => onOpenCase(linkedCase.id)}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#e8f0fe] px-4 py-1.5 text-xs font-medium text-[#1967d2] transition hover:bg-[#d3e3fd]"
              >
                查看案例 {linkedCase.id}
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
        <p className="mb-3 text-sm text-slate-600">{current.descZh}</p>
        <SimulatorHost type={active} />
        <p className="mt-4 text-xs text-slate-500">教学模拟。全库 {LIBRARY_COUNTS.numericalChecks} 项数值对照仅覆盖测试列出的条件。</p>
      </div>
        </>
      )}
      </div>
    </div>
  );
};
