import React, { useEffect, useState } from 'react';
import { RotateCcw, SlidersHorizontal } from 'lucide-react';
import type { SimulatorType } from '@library/schema/schemas';
import {
  SimulatorPresetProvider,
  type SimulatorPresetConfig,
} from './SimulatorPresetContext';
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

function renderSimulator(type: SimulatorType): React.ReactNode {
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
}

export const SimulatorHost: React.FC<{
  type: SimulatorType;
  preset?: SimulatorPresetConfig;
  caseId?: string;
}> = ({ type, preset, caseId }) => {
  const [useCasePreset, setUseCasePreset] = useState<boolean>(Boolean(preset));
  const [resetNonce, setResetNonce] = useState<number>(0);

  useEffect(() => {
    setUseCasePreset(Boolean(preset));
    setResetNonce((n) => n + 1);
  }, [type, caseId, preset]);

  const activeParams = useCasePreset && preset ? preset.params : undefined;
  const paramEntries = preset ? Object.entries(preset.params).slice(0, 6) : [];

  return (
    <div className="space-y-3">
      {preset && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#a8c7fa] bg-[#f0f4f9] px-4 py-3">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#1967d2]">
              <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" />
              <span>
                {useCasePreset
                  ? `已载入本案专属参数：${preset.labelZh}`
                  : `当前处于通用基线模式（可一键切回 ${caseId ?? '本案'} 参数）`}
              </span>
            </div>
            {preset.targetHintZh && (
              <p className="text-[11px] leading-relaxed text-[#444746]">
                {preset.targetHintZh}
              </p>
            )}
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {paramEntries.map(([k, v]) => (
                <span
                  key={k}
                  className="rounded-md bg-white px-2 py-0.5 font-mono text-[10px] font-medium text-[#444746] ring-1 ring-[#dadce0]"
                >
                  {k}={String(v)}
                </span>
              ))}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setUseCasePreset(true);
                setResetNonce((n) => n + 1);
              }}
              className={`rounded-full px-3 py-1.5 text-[11px] font-medium transition ${
                useCasePreset
                  ? 'bg-[#1a73e8] text-white'
                  : 'border border-[#dadce0] bg-white text-[#1967d2] hover:bg-[#e8f0fe]'
              }`}
            >
              载入本案参数
            </button>
            <button
              type="button"
              onClick={() => {
                setUseCasePreset(false);
                setResetNonce((n) => n + 1);
              }}
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-medium transition ${
                !useCasePreset
                  ? 'bg-[#1f1f1f] text-white'
                  : 'border border-[#dadce0] bg-white text-[#444746] hover:bg-[#f8f9fa]'
              }`}
            >
              <RotateCcw className="h-3 w-3" />
              通用默认
            </button>
          </div>
        </div>
      )}

      <SimulatorPresetProvider params={activeParams}>
        <div key={`${type}-${caseId ?? 'sandbox'}-${useCasePreset ? 'preset' : 'def'}-${resetNonce}`}>
          {renderSimulator(type)}
        </div>
      </SimulatorPresetProvider>
    </div>
  );
};
