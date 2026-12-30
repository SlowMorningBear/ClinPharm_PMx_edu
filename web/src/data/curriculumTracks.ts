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
    shortTitleZh: 'Track 0 · 入门与中级阶梯 (Foundations)',
    titleZh: '临床药理与 PMx 基础阶梯：NCA、房室蓄积、幂模型、E-R、SCM、静态 DDI 与肝肾损定标',
    titleEn: 'Foundations Ladder (Intermediate): NCA Traps, 1/2-CMT R_ac, Power Model, Logistic E-R, PopPK SCM, Static DDI, Food/BE & Organ Dosing',
    descriptionZh
      : '专为 Fellow、初级临床药理师与转行 PMx 科学家打造的 8 课核心基石：打通 NCA 梯形外推、一/二房室有效半衰期、剂量比例性、基础 E-R 逻辑回归、PopPK 协变量前向/后向筛选、ICH M12 静态 DDI 手算、90% CI 食物/BE 与肝肾损减量定标。',
    badgeColor: 'bg-[#e6f4ea] text-[#137333] ring-transparent',
    caseIds: ['C105', 'C106', 'C107', 'C108', 'C109', 'C110', 'C111', 'C112'],
  },
  {
    id: 'TRACK_FIH_SM_DMPK',
    shortTitleZh: 'Track 1 · FIH 小分子与 DMPK 转化',
    titleZh: 'Pre-IND / FIH 小分子起始剂量、异速缩放/IVIVE 与安全门控',
    titleEn: 'FIH Small Molecule: NOAEL/MABEL, Mahmood RoE, AO-IVIVE, fu Shift, hERG, MIST & BIA 10-2474',
    descriptionZh:
      '系统攻克小分子首次人体核心壁垒：FDA 2005/MABEL 三角定标、垂直异速偏移、醛氧化酶 IVIVE 低估、种属 fu 漂移、BCS II 亚比例 SDD、超比例暴露封顶、hERG/MIST、哨兵伞形方案、MAD 蓄积、前药酯酶与毒理种属论证。',
    badgeColor: 'bg-[#e8f0fe] text-[#1967d2] ring-transparent',
    caseIds: ['C13', 'C69', 'C70', 'C71', 'C72', 'C73', 'C74', 'C75', 'C76', 'C77', 'C78', 'C79', 'C80'],
  },
  {
    id: 'TRACK_FIH_ONC',
    shortTitleZh: 'Track 2 · FIH 肿瘤与前沿模态爬坡',
    titleZh: '肿瘤 Pre-IND / FIH：ICH S9、BOIN、双抗/掩蔽体、ADC 与核药首剂',
    titleEn: 'FIH Oncology: STD10/HNSTD, ATD/BOIN, ADC Stability, Probody/TCE MABEL, RLT Microdosing & Backfill',
    descriptionZh:
      '覆盖肿瘤 FIH 全套高阶工艺：1/10 STD10 vs 1/6 HNSTD、3+3 升级 ATD+BOIN、TCE MABEL/SUD、掩蔽双抗 Probody 泄漏窗、ADC 载荷 HNSTD、Ac-225/微剂量诊疗核药、共价/TMDD 及 FIH 早期 Backfill 捕获 MBED。',
    badgeColor: 'bg-[#fce8e6] text-[#c5221f] ring-transparent',
    caseIds: ['C01', 'C14', 'C26', 'C28', 'C81', 'C82', 'C83', 'C84', 'C85', 'C86'],
  },
  {
    id: 'TRACK_FIH_BIOLOGICS',
    shortTitleZh: 'Track 3 · FIH 大分子、CNS 与抗感染',
    titleZh: '大分子、CNS 脑穿梭、抗感染 HFIM 与罕见病首次人体实战',
    titleEn: 'FIH Biologics & Specialty: TGN1412 CRA, TMDD, Surrogate mAb, YTE, FIH-SC, PET RO, TfR1 & HFIM',
    descriptionZh:
      '深潜大分子与特色治疗域 FIH：TGN1412 固相 CRA、强 TMDD 抗原黑洞、无交叉反应替代抗体、YTE 超长洗脱、FIH-SC 淋巴吸收、可溶性总/游离靶点、CNS PET RO、TfR1 脑穿梭、抗感染 HFIM、共价转化、口服肽滴定与罕见病 First-in-Patient。',
    badgeColor: 'bg-[#f3e8fd] text-[#7627bb] ring-transparent',
    caseIds: ['C46', 'C87', 'C88', 'C89', 'C90', 'C91', 'C92', 'C93', 'C94', 'C95', 'C96', 'C97', 'C98'],
  },
  {
    id: 'TRACK_FIH_NEXTGEN',
    shortTitleZh: 'Track 4 · FIH 核酸、CGT 与局部缩放',
    titleZh: '核酸、CAR-T、AAV、体内 CRISPR 与吸入/眼部局部 FIH 首次人体',
    titleEn: 'FIH Next-Gen Modalities: GalNAc-siRNA, IT-ASO CSF Scaling, AAV NAb, CAR-T, mRNA-LNP & Local OIP/IVT',
    descriptionZh:
      '聚焦最前沿模态的 FIH 定标：GalNAc-siRNA 肝内 RISC 缩放、鞘内 ASO 脑脊液容积缩放与 DRG 监控、AAV9 不可重复首剂与 NAb 阈值、CAR-T 细胞动力学与错峰、体内 CRISPR、mRNA-LNP CARPA 及肺重/玻璃体局部缩放。',
    badgeColor: 'bg-[#e4f7fb] text-[#007b83] ring-transparent',
    caseIds: ['C09', 'C42', 'C44', 'C99', 'C100', 'C101', 'C102', 'C103', 'C104'],
  },
  {
    id: 'TRACK_ONC_OPT',
    shortTitleZh: 'Track 5 · 肿瘤剂量优化与联合',
    titleZh: 'Project Optimus 剂量优化、TGI-OS 与联合/间歇策略',
    titleEn: 'Optimus Dose Optimization, ODAC, TGI-OS, Combo & Intermittent',
    descriptionZh:
      '精通吸收饱和与无缝双剂量优化、PI3K ODAC 撤市警示、Claret/Bruno TGI-OS 联合建模、肿瘤联合贡献拆分、ADC 旁观者效应与间歇药物假期。',
    badgeColor: 'bg-[#e6f4ea] text-[#137333] ring-transparent',
    caseIds: ['C02', 'C16', 'C25', 'C27', 'C29', 'C30', 'C118'],
  },
  {
    id: 'TRACK_BIOPHARM',
    shortTitleZh: 'Track 6 · 制剂、食物与桥接',
    titleZh: '生物药剂学、食物/rBA、RSABE 与吸入/复杂剂型桥接',
    titleEn: 'Food Effect (Positive & BCS III Negative), FFP→Tablet rBA, RSABE, IVIVC, SNAC, rHuPH20 SC & Pulmonary OIP PBBM',
    descriptionZh:
      '掌握 rHuPH20 大体积皮下桥接、CMC 停产换商业片与正向/BCS III 负向食物效应、GLP-1 胃排空延迟、高变异药 RSABE、Level A IVIVC、SNAC 环肽与经口吸入（OIP）肺部 PBBM 虚拟生物等效。',
    badgeColor: 'bg-[#fef7e0] text-[#b06000] ring-transparent',
    caseIds: ['C15', 'C17', 'C24', 'C34', 'C35', 'C36', 'C48', 'C68', 'C113'],
  },
  {
    id: 'TRACK_DDI_SAFETY',
    shortTitleZh: 'Track 7 · DDI、AME、QTc 与器官损',
    titleZh: 'ICH M12 DDI/转运体、人 [14C] AME、PBPK、C-QTc 与肝肾损标签',
    titleEn: 'ICH M12, Human [14C] AME & IV Microtracer, TDI/PBPK, CP-I, OCT2, QTc & Organ Label',
    descriptionZh:
      '系统覆盖 ADC 三分析物、Lu-177 肾损剂量学、C-QTc 豁免 TQT、游离暴露肝肾损调量、Ritonavir 强抑、TDI/自诱导 PBPK、CP-I 生物标志物、假性肌酐升高与人 [14C] 物质平衡/微示踪研究。',
    badgeColor: 'bg-[#fce8e6] text-[#c5221f] ring-transparent',
    caseIds: ['C03', 'C04', 'C06', 'C12', 'C20', 'C31', 'C32', 'C33', 'C114'],
  },
  {
    id: 'TRACK_IMMUNO_RARE',
    shortTitleZh: 'Track 8 · 自免、生物药与罕见病',
    titleZh: '自免单抗、FcRn、生物类似药、IBD 与罕见病 ERT',
    titleEn: 'Autoimmune Biologics, ADA/NAb, FcRn QSP, Biosimilar, TYK2 & ERT',
    descriptionZh:
      '涵盖 ICH M15 单抗改频、Phase 3 高滴度 NAb 危机、FcRn 拮抗剂 IgG QSP、351(k) 生物类似药 3 臂桥接、IBD 粪便漏药、ERT 替代终点与 TYK2 选择窗。',
    badgeColor: 'bg-[#f3e8fd] text-[#7627bb] ring-transparent',
    caseIds: ['C05', 'C11', 'C37', 'C38', 'C39', 'C40', 'C41'],
  },
  {
    id: 'TRACK_INFECTIOUS_SP',
    shortTitleZh: 'Track 9 · 抗感染、疫苗与特殊人群',
    titleZh: '抗感染 PTA、疫苗 CoP、长效注射剂与新生儿/儿科/妊娠人群',
    titleEn: 'Antimicrobial PTA, Vaccine CoP, LAI Flip-Flop, Neonatal Ontogeny & PLLR',
    descriptionZh:
      '实战重症 ICU 肾亢进蒙特卡洛 PTA、长效 HIV 注射剂耐药长尾、婴幼儿 YTE 单抗、ICH E11A 儿科外推、新生儿 Rhodin 发育成熟度定标、疫苗双指数 CoP 加强针及妊娠 PLLR PBPK。',
    badgeColor: 'bg-[#e4f7fb] text-[#007b83] ring-transparent',
    caseIds: ['C10', 'C19', 'C21', 'C22', 'C23', 'C66', 'C67', 'C117'],
  },
  {
    id: 'TRACK_CNS_NEXTGEN',
    shortTitleZh: 'Track 10 · CNS、核酸与 REMS',
    titleZh: 'CNS ARIA、GalNAc-siRNA、鞘内 ASO、mRNA-LNP 与 REMS',
    titleEn: 'CNS ARIA-E, GalNAc-siRNA, IT-ASO NfL, mRNA Anti-PEG ABC & Mavacamten REMS',
    descriptionZh:
      '覆盖抗 Aβ 单抗 ARIA-E 与 SC 桥接、GalNAc-siRNA 长效解耦、鞘内 ASO 与 NfL 替代终点、mRNA 抗 PEG ABC 现象及 Mavacamten CYP2C19 REMS 管控。',
    badgeColor: 'bg-[#e8f0fe] text-[#0b57d0] ring-transparent',
    caseIds: ['C07', 'C08', 'C43', 'C45', 'C47'],
  },
  {
    id: 'TRACK_PMX_GOV',
    shortTitleZh: 'Track 11 · Principal PMx 与全球治理',
    titleZh: 'Principal 级 PMx 方法学、RWE、AI/ML 与全球同步申报',
    titleEn: 'Beal M3 BLQ, Time-Varying CL, MRCT/PGx, RWE, AI/ML & Form 483',
    descriptionZh:
      '直击顶级药理学家核心工艺：ICH E17 MRCT 与 UGT1A1、高 BLQ M3 似然法、免疫治疗时变 CL 反向因果混杂、RWE 外部对照、AI/SciML 可信度、美欧日中统筹及 483 核查挽救。',
    badgeColor: 'bg-[#f0f4f9] text-[#444746] ring-transparent',
    caseIds: ['C18', 'C49', 'C50', 'C51', 'C52', 'C53', 'C54', 'C115'],
  },
  {
    id: 'TRACK_PMX_MASTERY',
    shortTitleZh: 'Track 12 · 核心 PMx 建模大师课',
    titleZh: '核心定量药理模型决策：MCP-Mod、ICH E20 自适应、GOF/FFEM、TDI-PBPK、纵横联合、MBMA、Friberg 与局部 VBE',
    titleEn: 'Core Pharmacometrics Mastery: MCP-Mod, ICH E20 Adaptive SSR, GOF/$MIX/FFEM, TDI-PBPK, Joint OS, Local VBE, MBMA, Friberg & FIM',
    descriptionZh:
      '纯粹以定量模型产生临床决策核心依据：FDA Fit-for-Purpose MCP-Mod、ICH E20 自适应无缝样本量重估、MBMA 竞品对标、Friberg 骨髓抑制、D-Optimal FIM、延迟启动疾病进展、RTTE、CTS/QSP-VBE、PopPK GOF/$MIX/FFEM、肝肠 TDI-PBPK、纵横联合 OS 与局部 IVPT-VBE。',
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
