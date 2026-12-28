import React from 'react';
import type { SimulatorType } from '@library/schema/schemas';
import { TceMabelSudSimulator } from './TceMabelSudSimulator';
import { OptimusErSimulator } from './OptimusErSimulator';
import { AdcMultiAnalyteSimulator } from './AdcMultiAnalyteSimulator';
import { RltDosimetrySimulator } from './RltDosimetrySimulator';
import { MabRegimenBridgeSimulator } from './MabRegimenBridgeSimulator';
import { DdiCqtcLabSimulator } from './DdiCqtcLabSimulator';
import { CnsAriaScSimulator } from './CnsAriaScSimulator';
import { SirnaPkPdSimulator } from './SirnaPkPdSimulator';
import { CartCkSimulator } from './CartCkSimulator';
import { PediatricBridgeSimulator } from './PediatricBridgeSimulator';
import { AdaImpactSimulator } from './AdaImpactSimulator';
import { OrganImpairmentSimulator } from './OrganImpairmentSimulator';
import { ProtacDegraderSimulator } from './ProtacDegraderSimulator';
import { AlphaTatRecoilSimulator } from './AlphaTatRecoilSimulator';
import { ScRhuph20Simulator } from './ScRhuph20Simulator';
import { FoodFormulationSimulator } from './FoodFormulationSimulator';
import {
  AntimicrobialPtaSimulator,
  BlqM3TvcSimulator,
  CnsBbbPetRoSimulator,
  CovalentToSimulator,
  FcrnIggQspSimulator,
  LaiFlipFlopSimulator,
  TgiOsJointSimulator,
  TmddQssSinkSimulator,
} from './AdvancedSimulatorsPack';
import {
  DiseaseProgRtteSimulator,
  DOptimalFimSimulator,
  FribergMyeloSimulator,
  MbmaBenchmarkSimulator,
} from './PmxMasterySimulatorsPack';
import {
  JointBiomarkerSurvivalSimulator,
  LocalPbbmIvptSimulator,
  PbpkTdiAutoInductionSimulator,
  PopPkGofDiagnosticsSimulator,
} from './AdvancedPmxSimulatorsPack';
import {
  McpModDoseFindingSimulator,
  NeonatalOntogenySimulator,
  PulmonaryOipPbbmSimulator,
  VaccinePersistenceSimulator,
} from './FrontierPmxSimulatorsPack';
import {
  FihSadMadEscalationSimulator,
  FihSafetyMistSimulator,
  FihStartingDoseSimulator,
  HumanPkPredictionSimulator,
} from './FihFrontierSimulatorsPack';

export const SimulatorHost: React.FC<{ type: SimulatorType }> = ({ type }) => {
  switch (type) {
    case 'tce_mabel_sud':
      return <TceMabelSudSimulator />;
    case 'optimus_er_tradeoff':
      return <OptimusErSimulator />;
    case 'adc_multianalyte':
      return <AdcMultiAnalyteSimulator />;
    case 'rlt_dosimetry':
      return <RltDosimetrySimulator />;
    case 'mab_regimen_bridge':
      return <MabRegimenBridgeSimulator />;
    case 'ddi_cqtc_lab':
      return <DdiCqtcLabSimulator />;
    case 'cns_aria_sc_bridge':
      return <CnsAriaScSimulator />;
    case 'sirna_pkpd_decouple':
      return <SirnaPkPdSimulator />;
    case 'cart_cellular_kinetics':
      return <CartCkSimulator />;
    case 'pediatric_allometry':
      return <PediatricBridgeSimulator />;
    case 'ada_clearance_impact':
      return <AdaImpactSimulator />;
    case 'organ_impairment_label':
      return <OrganImpairmentSimulator />;
    case 'protac_degrader_pkpd':
      return <ProtacDegraderSimulator />;
    case 'alpha_tat_recoil':
      return <AlphaTatRecoilSimulator />;
    case 'sc_rhuph20_ni_bridge':
      return <ScRhuph20Simulator />;
    case 'food_formulation_rba':
      return <FoodFormulationSimulator />;
    case 'antimicrobial_pta':
      return <AntimicrobialPtaSimulator />;
    case 'lai_flipflop_tail':
      return <LaiFlipFlopSimulator />;
    case 'tgi_os_joint':
      return <TgiOsJointSimulator />;
    case 'tmdd_qss_sink':
      return <TmddQssSinkSimulator />;
    case 'covalent_to_turnover':
      return <CovalentToSimulator />;
    case 'fcrn_igg_qsp':
      return <FcrnIggQspSimulator />;
    case 'cns_bbb_pet_ro':
      return <CnsBbbPetRoSimulator />;
    case 'blq_m3_tvc_bias':
      return <BlqM3TvcSimulator />;
    case 'mbma_benchmark_pos':
      return <MbmaBenchmarkSimulator />;
    case 'friberg_myelosuppression':
      return <FribergMyeloSimulator />;
    case 'doptimal_fim_design':
      return <DOptimalFimSimulator />;
    case 'disease_prog_rtte':
      return <DiseaseProgRtteSimulator />;
    case 'poppk_gof_diagnostics':
      return <PopPkGofDiagnosticsSimulator />;
    case 'pbpk_tdi_autoinduction':
      return <PbpkTdiAutoInductionSimulator />;
    case 'joint_biomarker_survival':
      return <JointBiomarkerSurvivalSimulator />;
    case 'local_pbbm_ivpt':
      return <LocalPbbmIvptSimulator />;
    case 'mcp_mod_dose_finding':
      return <McpModDoseFindingSimulator />;
    case 'neonatal_ontogeny_pbpk':
      return <NeonatalOntogenySimulator />;
    case 'vaccine_immune_persistence':
      return <VaccinePersistenceSimulator />;
    case 'pulmonary_oip_pbbm':
      return <PulmonaryOipPbbmSimulator />;
    case 'fih_starting_dose_translator':
      return <FihStartingDoseSimulator />;
    case 'human_pk_ivive_allometry':
      return <HumanPkPredictionSimulator />;
    case 'fih_sad_mad_escalation':
      return <FihSadMadEscalationSimulator />;
    case 'fih_safety_margin_mist':
      return <FihSafetyMistSimulator />;
  }
};
