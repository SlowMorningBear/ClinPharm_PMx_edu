export type TrackId = 'TRACK_FIH' | 'TRACK_DOSE' | 'TRACK_SAFETY' | 'TRACK_GLOBAL';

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
    shortTitleZh: 'Track 1 · FIH 与前沿新模态',
    titleZh: 'FIH 转化、早研破冰与前沿新模态',
    titleEn: 'FIH Translation & Frontier Modalities (TCE / CAR-T / PROTAC / α-TAT)',
    descriptionZh:
      '攻克双抗 MABEL 与 Step-Up 削峰、CAR-T/AAV 活细胞与病毒载体药理、PROTAC 催化钩状效应及 MIST 裂解代谢物、Ac-225 高 LET α 核药反冲子体剂量学。',
    badgeColor: 'bg-sky-100 text-sky-800 ring-sky-200',
    caseIds: ['C01', 'C09', 'C13', 'C14'],
  },
  {
    id: 'TRACK_DOSE',
    shortTitleZh: 'Track 2 · 剂量优化与剂型桥接',
    titleZh: 'Project Optimus 剂量优化、制剂 rBA 与生物药皮下桥接',
    titleEn: 'Dose Optimization, Food/rBA Bridging & Biologics Lifecycle',
    descriptionZh:
      '系统掌握 Project Optimus 吸收饱和与 ODAC 撤市警示、CMC 停产 FFP 换商业片与食物效应（Zytiga vs Venclexta）、ICH M15 单抗改频与 rHuPH20 大体积皮下桥接。',
    badgeColor: 'bg-emerald-100 text-emerald-800 ring-emerald-200',
    caseIds: ['C02', 'C05', 'C15', 'C16', 'C17'],
  },
  {
    id: 'TRACK_SAFETY',
    shortTitleZh: 'Track 3 · 安全窗、DDI、QTc 与免疫原性',
    titleZh: '多模态安全窗、DDI、QTc、CNS 与免疫原性危机',
    titleEn: 'Safety Windows, ICH M12 DDI, C-QTc, CNS ARIA, siRNA & ADA',
    descriptionZh:
      '覆盖 ADC 三分析物 ILD 管控、Lu-177 肾损剂量学、ICH M12 DDI 与 C-QTc 豁免 TQT、CNS 单抗 APOE ε4 ARIA-E 风险、GalNAc-siRNA 长效解耦及 III 期高滴度 NAb 危机。',
    badgeColor: 'bg-amber-100 text-amber-800 ring-amber-200',
    caseIds: ['C03', 'C04', 'C06', 'C07', 'C08', 'C11'],
  },
  {
    id: 'TRACK_GLOBAL',
    shortTitleZh: 'Track 4 · 儿科、全球 MRCT 与 NDA 审评',
    titleZh: 'ICH E11A 儿科外推、全球 MRCT/PGx 与 NDA 审评作战',
    titleEn: 'Pediatric Extrapolation, Global MRCT/UGT1A1 & NDA Filing War Room',
    descriptionZh:
      '聚焦后期注册与全球同步申报：儿科异速缩放体重分段、肝肾损伤游离暴露（fu）与 USPI 标签撰拟，以及 ICH E17 全球 MRCT 与 UGT1A1*28/*6 药物基因组学分层策略。',
    badgeColor: 'bg-indigo-100 text-indigo-800 ring-indigo-200',
    caseIds: ['C10', 'C12', 'C18'],
  },
];

export function getTrackForCase(caseId: string): CurriculumTrack {
  return (
    CURRICULUM_TRACKS.find((t) => t.caseIds.includes(caseId)) ?? CURRICULUM_TRACKS[0]
  );
}
