import type { CampaignArchetypeId, CampaignDifficulty, CampaignStartStage } from '@web/engine/campaignEngine';
import { CASE_SUMMARIES } from '@web/data/libraryMeta';

// Shared by local profile validation and hash navigation. These must stay
// independent of the lazy-loaded simulation engine.
export const casesById = new Map(CASE_SUMMARIES.map(c => [c.id, c]));
export const archetypes = [
  'ORAL_KINASE', 'TOPO1_ADC', 'CD3_TCE', 'ORAL_PROTAC', 'ALPHA_RLT',
  'AUTOIMMUNE_MAB', 'GALNAC_SIRNA', 'CNS_BBB_MAB', 'ANTIMICROBIAL_PKPD',
] as const satisfies readonly CampaignArchetypeId[];
export const difficulties = ['STANDARD', 'PRINCIPAL_HARDCORE'] as const satisfies readonly CampaignDifficulty[];
export const startStages = ['STAGE_1_FIH', 'STAGE_3_POPPK_LAB', 'STAGE_5_OPTIMUS_FILING'] as const satisfies readonly CampaignStartStage[];
export const clinicIds = [
  'LAB_D1_UNIT_DRIFT', 'LAB_D2_BLQ_MDV_TRAP', 'LAB_D3_MISSING_ADDL', 'LAB_D4_IV_ARM_CONTAM',
  'LAB_D5_TIME_INVERSION', 'LAB_D6_CMT_MISASSIGN', 'NM_01_ZERO_GRADIENT_ALAG',
  'NM_02_COLLINEAR_KAPPA', 'NM_03_OMEGA_BOUNDARY_SHRINKAGE', 'NM_04_BLQ_M3_LAPLACIAN',
  'NM_05_STIFF_TMDD_ADVAN13', 'NM_06_LOG_TRANSFORM_ZERO_F',
] as const;
