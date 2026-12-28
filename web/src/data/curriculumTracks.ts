export type TrackId =
  | 'TRACK_FIH'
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
    id: 'TRACK_FIH',
    shortTitleZh: 'Track 1 · FIH 与前沿机制',
    titleZh: 'FIH 转化、早研破冰与前沿靶点机制',
    titleEn: 'FIH Translation, MABEL, Covalent, TMDD, PROTAC & α-TAT',
    descriptionZh:
      '攻克双抗 MABEL/SUD、CAR-T/AAV 动力学、PROTAC 钩状效应与 MIST、Ac-225 反冲剂量学、共价抑制剂靶点占有率解耦及 TMDD 抗原沉没。',
    badgeColor: 'bg-[#e8f0fe] text-[#1967d2] ring-transparent',
    caseIds: ['C01', 'C09', 'C13', 'C14', 'C26', 'C28'],
  },
  {
    id: 'TRACK_ONC_OPT',
    shortTitleZh: 'Track 2 · 肿瘤剂量与联合',
    titleZh: 'Project Optimus 剂量优化、TGI-OS 与联合/间歇策略',
    titleEn: 'Optimus Dose Optimization, ODAC, TGI-OS, Combo & Intermittent',
    descriptionZh:
      '精通吸收饱和与无缝双剂量优化、PI3K ODAC 撤市警示、Claret/Bruno TGI-OS 联合建模、肿瘤联合贡献拆分、ADC 旁观者效应与间歇药物假期。',
    badgeColor: 'bg-[#e6f4ea] text-[#137333] ring-transparent',
    caseIds: ['C02', 'C16', 'C25', 'C27', 'C29', 'C30'],
  },
  {
    id: 'TRACK_BIOPHARM',
    shortTitleZh: 'Track 3 · 制剂、食物与桥接',
    titleZh: '生物药剂学、食物/rBA、RSABE 与复杂剂型桥接',
    titleEn: 'Food Effect, FFP→Tablet rBA, RSABE, IVIVC, SNAC & rHuPH20 SC',
    descriptionZh:
      '掌握 rHuPH20 大体积皮下桥接、CMC 停产换商业片与食物效应、GLP-1 胃排空延迟、高变异药 RSABE、Level A IVIVC、SNAC 环肽与经口吸入（OIP）肺部 PBBM 虚拟生物等效。',
    badgeColor: 'bg-[#fef7e0] text-[#b06000] ring-transparent',
    caseIds: ['C15', 'C17', 'C24', 'C34', 'C35', 'C36', 'C48', 'C68'],
  },
  {
    id: 'TRACK_DDI_SAFETY',
    shortTitleZh: 'Track 4 · DDI、QTc 与器官损',
    titleZh: 'ICH M12 DDI/转运体、PBPK、C-QTc 与肝肾损标签',
    titleEn: 'ICH M12, TDI/PBPK, CP-I, OCT2 Pseudo-Nephrotox, QTc & Organ Label',
    descriptionZh:
      '系统覆盖 ADC 三分析物、Lu-177 肾损剂量学、C-QTc 豁免 TQT、游离暴露肝肾损调量、Ritonavir 强抑、TDI/自诱导 PBPK、CP-I 生物标志物与假性肌酐升高。',
    badgeColor: 'bg-[#fce8e6] text-[#c5221f] ring-transparent',
    caseIds: ['C03', 'C04', 'C06', 'C12', 'C20', 'C31', 'C32', 'C33'],
  },
  {
    id: 'TRACK_IMMUNO_RARE',
    shortTitleZh: 'Track 5 · 自免、生物药与罕见病',
    titleZh: '自免单抗、FcRn、生物类似药、IBD 与罕见病 ERT',
    titleEn: 'Autoimmune Biologics, ADA/NAb, FcRn QSP, Biosimilar, TYK2 & ERT',
    descriptionZh:
      '涵盖 ICH M15 单抗改频、Phase 3 高滴度 NAb 危机、FcRn 拮抗剂 IgG QSP、351(k) 生物类似药 3 臂桥接、IBD 粪便漏药、ERT 替代终点、TYK2 选择窗与自免 CAR-T。',
    badgeColor: 'bg-[#f3e8fd] text-[#7627bb] ring-transparent',
    caseIds: ['C05', 'C11', 'C37', 'C38', 'C39', 'C40', 'C41', 'C42'],
  },
  {
    id: 'TRACK_INFECTIOUS_SP',
    shortTitleZh: 'Track 6 · 抗感染与特殊人群',
    titleZh: '抗感染 PTA、疫苗免疫持久性、长效注射剂与新生儿/儿科/妊娠人群',
    titleEn: 'Antimicrobial PTA, Vaccine CoP, LAI Flip-Flop, Neonatal Ontogeny & PLLR',
    descriptionZh:
      '实战重症 ICU 肾亢进蒙特卡洛 PTA、长效 HIV 注射剂耐药长尾、婴幼儿 YTE 单抗、ICH E11A 儿科外推、新生儿 Rhodin 发育成熟度定标、疫苗双指数 CoP 加强针及妊娠 PLLR PBPK。',
    badgeColor: 'bg-[#e4f7fb] text-[#007b83] ring-transparent',
    caseIds: ['C10', 'C19', 'C21', 'C22', 'C23', 'C66', 'C67'],
  },
  {
    id: 'TRACK_CNS_NEXTGEN',
    shortTitleZh: 'Track 7 · CNS、核酸与基因编辑',
    titleZh: 'CNS 血脑屏障、鞘内 ASO、siRNA、mRNA 与体内 CRISPR',
    titleEn: 'CNS ARIA/BBB PET RO, IT-ASO NfL, siRNA, mRNA-LNP, CRISPR & REMS',
    descriptionZh:
      '覆盖抗 Aβ 单抗 ARIA-E、GalNAc-siRNA 长效解耦、鞘内 ASO 与 NfL 替代终点、体内 CRISPR LNP 敲除、mRNA 抗 PEG ABC 现象、BBB Kp,uu PET RO 与 Mavacamten REMS。',
    badgeColor: 'bg-[#e8f0fe] text-[#0b57d0] ring-transparent',
    caseIds: ['C07', 'C08', 'C43', 'C44', 'C45', 'C46', 'C47'],
  },
  {
    id: 'TRACK_PMX_GOV',
    shortTitleZh: 'Track 8 · Principal PMx 与全球治理',
    titleZh: 'Principal 级 PMx 方法学、RWE、AI/ML 与全球同步申报',
    titleEn: 'Beal M3 BLQ, Time-Varying CL, MRCT/PGx, RWE, AI/ML & Form 483',
    descriptionZh:
      '直击顶级药理学家核心工艺：ICH E17 MRCT 与 UGT1A1、高 BLQ M3 似然法、免疫治疗时变 CL 反向因果混杂、RWE 外部对照、AI/SciML 可信度、美欧日中统筹及 483 核查挽救。',
    badgeColor: 'bg-[#f0f4f9] text-[#444746] ring-transparent',
    caseIds: ['C18', 'C49', 'C50', 'C51', 'C52', 'C53', 'C54'],
  },
  {
    id: 'TRACK_PMX_MASTERY',
    shortTitleZh: 'Track 9 · 核心 PMx 建模大师课',
    titleZh: '核心定量药理模型决策：MCP-Mod、GOF/FFEM、TDI-PBPK、纵横联合、MBMA、Friberg 与局部 VBE',
    titleEn: 'Core Pharmacometrics Mastery: MCP-Mod, GOF/$MIX/FFEM, TDI-PBPK, Joint OS, Local VBE, MBMA, Friberg & FIM',
    descriptionZh:
      '纯粹以定量模型产生临床决策核心依据：FDA Fit-for-Purpose MCP-Mod 剂量探索、MBMA 竞品对标、Friberg 骨髓抑制、D-Optimal FIM、延迟启动疾病进展、RTTE、CTS/QSP-VBE、PopPK GOF/$MIX/FFEM、肝肠 TDI-PBPK、纵横联合 OS 与局部 IVPT-VBE！',
    badgeColor: 'bg-[#d3e3fd] text-[#041e49] ring-transparent',
    caseIds: ['C55', 'C56', 'C57', 'C58', 'C59', 'C60', 'C61', 'C62', 'C63', 'C64', 'C65'],
  },
];

export function getTrackForCase(caseId: string): CurriculumTrack {
  return (
    CURRICULUM_TRACKS.find((t) => t.caseIds.includes(caseId)) ?? CURRICULUM_TRACKS[0]
  );
}
