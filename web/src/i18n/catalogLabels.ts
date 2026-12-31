import type { DevelopmentPhase, Modality, TherapeuticArea } from '@library/schema/schemas';

// Keep the original English keys in URLs, filters and saved lessons.
export const categoryZh: Record<DevelopmentPhase | Modality | TherapeuticArea, string> = {
  'Pre-IND / FIH': 'IND 申请前 / 首次人体试验',
  'Phase 1': 'I 期',
  'Phase 1b / 2': 'Ib / II 期',
  'Phase 2b / 3': 'IIb / III 期',
  'NDA / BLA Filing': 'NDA / BLA 申报',
  'Post-Marketing': '上市后',
  'Small Molecule': '小分子',
  mAb: '单克隆抗体',
  ADC: '抗体偶联药物',
  'BsAb / TCE': '双特异性抗体 / T 细胞衔接器',
  Radiopharmaceutical: '放射性药物',
  Oligonucleotide: '寡核苷酸',
  'Cell & Gene Therapy': '细胞与基因治疗',
  Oncology: '肿瘤',
  Immunology: '免疫',
  CNS: '中枢神经系统',
  Cardiometabolic: '心血管与代谢',
  'Rare / Genetic': '罕见病与遗传病',
  'Infectious Disease': '感染性疾病',
};
