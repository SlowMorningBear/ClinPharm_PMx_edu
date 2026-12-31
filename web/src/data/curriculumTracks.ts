export type TrackId =
  | 'TRACK_FOUNDATIONS'
  | 'TRACK_FIH_SM_DMPK'
  | 'TRACK_FIH_ONC'
  | 'TRACK_FIH_BIOLOGICS'
  | 'TRACK_FIH_NEXTGEN'
  | 'TRACK_ONC_OPT'
  | 'TRACK_BIOPHARM'
  | 'TRACK_DDI_SAFETY'
  | 'TRACK_IMMUNO_RARE'
  | 'TRACK_INFECTIOUS_SP'
  | 'TRACK_CNS_NEXTGEN'
  | 'TRACK_PMX_GOV'
  | 'TRACK_PMX_MASTERY';

export interface CurriculumTrack {
  id: TrackId;
  shortTitleZh: string;
  titleZh: string;
  titleEn: string;
  descriptionZh: string;
  badgeColor: string;
  caseIds: string[];
}

export const CURRICULUM_TRACKS: CurriculumTrack[] = [
  {
    id: 'TRACK_FOUNDATIONS',
    shortTitleZh: '专题 0 · 基础概念',
    titleZh: '从非房室分析到群体药代动力学',
    titleEn: 'From noncompartmental analysis to population PK',
    descriptionZh: '练习选择终末相采样点、估算蓄积和判断剂量比例性，再分析暴露与应答、协变量、药物相互作用、生物等效性及肝肾功能受损的影响。',
    badgeColor: 'bg-[#e6f4ea] text-[#137333] ring-transparent',
    caseIds: ['C105', 'C106', 'C107', 'C108', 'C109', 'C110', 'C111', 'C112'],
  },
  {
    id: 'TRACK_FIH_SM_DMPK',
    shortTitleZh: '专题 1 · 小分子与 DMPK',
    titleZh: '如何根据非临床证据选择首次人体试验剂量',
    titleEn: 'Use nonclinical evidence to select a first-in-human dose',
    descriptionZh: '比较基于 NOAEL 和 MABEL 的起始剂量。分析异速缩放、醛氧化酶、蛋白结合、hERG 抑制和代谢物安全性，并回顾 BIA 10-2474 案例。',
    badgeColor: 'bg-[#e8f0fe] text-[#1967d2] ring-transparent',
    caseIds: ['C13', 'C69', 'C70', 'C71', 'C72', 'C73', 'C74', 'C75', 'C76', 'C77', 'C78', 'C79', 'C80'],
  },
  {
    id: 'TRACK_FIH_ONC',
    shortTitleZh: '专题 2 · 肿瘤药剂量递增',
    titleZh: '如何选择肿瘤药的起始剂量并安排剂量递增',
    titleEn: 'Choose a starting dose and plan dose escalation in oncology',
    descriptionZh: '结合 STD10 和 HNSTD 选择首次人体试验剂量。以抗体偶联药物、掩蔽型抗体、T 细胞衔接器和放射性配体为例，讨论加速滴定、BOIN 设计和扩充队列。',
    badgeColor: 'bg-[#fce8e6] text-[#c5221f] ring-transparent',
    caseIds: ['C01', 'C14', 'C26', 'C28', 'C81', 'C82', 'C83', 'C84', 'C85', 'C86'],
  },
  {
    id: 'TRACK_FIH_BIOLOGICS',
    shortTitleZh: '专题 3 · 生物药与特殊疗法',
    titleZh: '如何利用靶点结合和非临床证据评估风险',
    titleEn: 'Assess risk using target engagement and nonclinical evidence',
    descriptionZh: '分析细胞因子释放、靶介导药物处置、替代抗体、Fc 改造、皮下给药、PET 受体占有率、TfR1 介导的转运和中空纤维感染模型。',
    badgeColor: 'bg-[#f3e8fd] text-[#7627bb] ring-transparent',
    caseIds: ['C46', 'C87', 'C88', 'C89', 'C90', 'C91', 'C92', 'C93', 'C94', 'C95', 'C96', 'C97', 'C98'],
  },
  {
    id: 'TRACK_FIH_NEXTGEN',
    shortTitleZh: '专题 4 · 核酸、细胞与基因治疗',
    titleZh: '如何为新疗法和局部给药设计首次人体试验',
    titleEn: 'Plan first-in-human studies for novel therapies and local delivery',
    descriptionZh: '比较 GalNAc–siRNA、鞘内给药的反义寡核苷酸、AAV 载体、CAR-T 和 mRNA 递送。评估吸入与玻璃体腔给药的局部暴露。',
    badgeColor: 'bg-[#e4f7fb] text-[#007b83] ring-transparent',
    caseIds: ['C09', 'C42', 'C44', 'C99', 'C100', 'C101', 'C102', 'C103', 'C104'],
  },
  {
    id: 'TRACK_ONC_OPT',
    shortTitleZh: '专题 5 · 肿瘤药剂量优化',
    titleZh: '如何权衡疗效、毒性和给药安排',
    titleEn: 'Balance efficacy, toxicity and dosing schedules',
    descriptionZh: '结合 Project Optimus 和咨询委员会的讨论比较给药方案。分析肿瘤生长抑制与生存结局的关系，评估联合用药和间歇给药。',
    badgeColor: 'bg-[#e6f4ea] text-[#137333] ring-transparent',
    caseIds: ['C02', 'C16', 'C25', 'C27', 'C29', 'C30', 'C118'],
  },
  {
    id: 'TRACK_BIOPHARM',
    shortTitleZh: '专题 6 · 制剂与桥接研究',
    titleZh: '如何评估食物效应、生物等效性和给药途径变更',
    titleEn: 'Assess food effects, bioequivalence and changes in route',
    descriptionZh: '比较相对生物利用度、参比制剂标度的平均生物等效性和体内外相关性（IVIVC），并评估吸收促进剂、皮下给药和吸入制剂模型。',
    badgeColor: 'bg-[#fef7e0] text-[#b06000] ring-transparent',
    caseIds: ['C15', 'C17', 'C24', 'C34', 'C35', 'C36', 'C48', 'C68', 'C113'],
  },
  {
    id: 'TRACK_DDI_SAFETY',
    shortTitleZh: '专题 7 · 药物相互作用与安全性',
    titleZh: '如何评估药物相互作用、QTc 和肝肾功能的影响',
    titleEn: 'Evaluate drug interactions, QTc and the effects of organ impairment',
    descriptionZh: '按 ICH M12 评估相互作用。分析放射性标记质量平衡研究、静脉微示踪、时间依赖性抑制、PBPK、转运体生物标志物、QTc 和肝肾功能受损时的给药方案。',
    badgeColor: 'bg-[#fce8e6] text-[#c5221f] ring-transparent',
    caseIds: ['C03', 'C04', 'C06', 'C12', 'C20', 'C31', 'C32', 'C33', 'C114'],
  },
  {
    id: 'TRACK_IMMUNO_RARE',
    shortTitleZh: '专题 8 · 生物药与罕见病',
    titleZh: '如何评估免疫原性并比较治疗性蛋白',
    titleEn: 'Assess immunogenicity and compare therapeutic proteins',
    descriptionZh: '分析抗药抗体和中和抗体，讨论 FcRn 模型、生物类似药、TYK2 抑制和酶替代治疗。',
    badgeColor: 'bg-[#f3e8fd] text-[#7627bb] ring-transparent',
    caseIds: ['C05', 'C11', 'C37', 'C38', 'C39', 'C40', 'C41'],
  },
  {
    id: 'TRACK_INFECTIOUS_SP',
    shortTitleZh: '专题 9 · 感染与特殊人群',
    titleZh: '如何确定目标暴露并针对不同人群调整剂量',
    titleEn: 'Set exposure targets and adapt dosing for different populations',
    descriptionZh: '评估抗感染药物达标概率、疫苗保护相关指标、吸收限速的药代动力学、新生儿器官功能发育，以及妊娠和哺乳期用药说明。',
    badgeColor: 'bg-[#e4f7fb] text-[#007b83] ring-transparent',
    caseIds: ['C10', 'C19', 'C21', 'C22', 'C23', 'C66', 'C67', 'C117'],
  },
  {
    id: 'TRACK_CNS_NEXTGEN',
    shortTitleZh: '专题 10 · 中枢神经系统、核酸疗法与风险管理',
    titleZh: '如何解读长期应答并管理治疗风险',
    titleEn: 'Interpret long-term responses and manage treatment risks',
    descriptionZh: '讨论 ARIA-E、GalNAc–siRNA、鞘内给药的反义寡核苷酸与神经丝轻链、抗 PEG 抗体反应，以及 mavacamten 的风险管理。',
    badgeColor: 'bg-[#e8f0fe] text-[#0b57d0] ring-transparent',
    caseIds: ['C07', 'C08', 'C43', 'C45', 'C47'],
  },
  {
    id: 'TRACK_PMX_GOV',
    shortTitleZh: '专题 11 · 全球研发与监管',
    titleZh: '如何评价不同地区和人群中的模型与证据',
    titleEn: 'Evaluate models and evidence across regions and populations',
    descriptionZh: '处理低于定量下限的数据和时变清除率，评估多区域临床试验、药物遗传学、真实世界证据、机器学习和核查发现。',
    badgeColor: 'bg-[#f0f4f9] text-[#444746] ring-transparent',
    caseIds: ['C18', 'C49', 'C50', 'C51', 'C52', 'C53', 'C54', 'C115'],
  },
  {
    id: 'TRACK_PMX_MASTERY',
    shortTitleZh: '专题 12 · 进阶建模',
    titleZh: '如何设计研究、诊断模型和量化不确定性',
    titleEn: 'Design studies, diagnose models and quantify uncertainty',
    descriptionZh: '练习最优设计、MCP-Mod、自适应设计、混合模型与全协变量模型诊断。通过 PBPK、联合生存模型、虚拟生物等效性、基于模型的荟萃分析和骨髓抑制案例检验假设。',
    badgeColor: 'bg-[#d3e3fd] text-[#041e49] ring-transparent',
    caseIds: ['C55', 'C56', 'C57', 'C58', 'C59', 'C60', 'C61', 'C62', 'C63', 'C64', 'C65', 'C116'],
  },
];

export function getTrackForCase(caseId: string): CurriculumTrack {
  return (
    CURRICULUM_TRACKS.find((t) => t.caseIds.includes(caseId)) ?? CURRICULUM_TRACKS[0]
  );
}

// The lesson numbers follow publication order. Learners follow the track order.
const syllabus = CURRICULUM_TRACKS.flatMap(track => track.caseIds);

export function nextLessonId(completed: string[], after?: string): string | undefined {
  const start = after ? syllabus.indexOf(after) + 1 : 0;
  return [...syllabus.slice(start), ...syllabus.slice(0, start)]
    .find(id => id !== after && !completed.includes(id));
}

export function learningTarget(completed: string[], recent?: { caseId: string; act?: number; question?: string }) {
  if (recent && !completed.includes(recent.caseId)) {
    return { caseId: recent.caseId, act: recent.act ?? 1, question: recent.question, label: '继续学习' };
  }
  const next = nextLessonId(completed, recent?.caseId);
  if (!next) return { caseId: recent?.caseId ?? syllabus[0], act: 1, label: '复习案例' };
  return { caseId: next, act: 1, label: completed.length ? '学习下一课' : '开始第一课' };
}
