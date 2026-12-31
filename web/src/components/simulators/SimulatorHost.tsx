import { useText } from '@web/i18n';
import React, { Suspense, lazy, useEffect, useState } from 'react';
import { RotateCcw, SlidersHorizontal } from 'lucide-react';
import type { SimulatorType } from '@library/schema/schemas';
import {
  SimulatorPresetProvider,
  type SimulatorPresetConfig,
} from './SimulatorPresetContext';

// Lazy-loaded simulator components & domain packs (reduces initial SimulatorHost bundle by >80%)
const TceMabelSudSimulator = lazy(() =>
  import('./TceMabelSudSimulator').then((m) => ({ default: m.TceMabelSudSimulator }))
);
const OptimusErSimulator = lazy(() =>
  import('./OptimusErSimulator').then((m) => ({ default: m.OptimusErSimulator }))
);
const AdcMultiAnalyteSimulator = lazy(() =>
  import('./AdcMultiAnalyteSimulator').then((m) => ({ default: m.AdcMultiAnalyteSimulator }))
);
const RltDosimetrySimulator = lazy(() =>
  import('./RltDosimetrySimulator').then((m) => ({ default: m.RltDosimetrySimulator }))
);
const MabRegimenBridgeSimulator = lazy(() =>
  import('./MabRegimenBridgeSimulator').then((m) => ({ default: m.MabRegimenBridgeSimulator }))
);
const DdiCqtcLabSimulator = lazy(() =>
  import('./DdiCqtcLabSimulator').then((m) => ({ default: m.DdiCqtcLabSimulator }))
);
const CnsAriaScSimulator = lazy(() =>
  import('./CnsAriaScSimulator').then((m) => ({ default: m.CnsAriaScSimulator }))
);
const SirnaPkPdSimulator = lazy(() =>
  import('./SirnaPkPdSimulator').then((m) => ({ default: m.SirnaPkPdSimulator }))
);
const CartCkSimulator = lazy(() =>
  import('./CartCkSimulator').then((m) => ({ default: m.CartCkSimulator }))
);
const PediatricBridgeSimulator = lazy(() =>
  import('./PediatricBridgeSimulator').then((m) => ({ default: m.PediatricBridgeSimulator }))
);
const AdaImpactSimulator = lazy(() =>
  import('./AdaImpactSimulator').then((m) => ({ default: m.AdaImpactSimulator }))
);
const OrganImpairmentSimulator = lazy(() =>
  import('./OrganImpairmentSimulator').then((m) => ({ default: m.OrganImpairmentSimulator }))
);
const ProtacDegraderSimulator = lazy(() =>
  import('./ProtacDegraderSimulator').then((m) => ({ default: m.ProtacDegraderSimulator }))
);
const AlphaTatRecoilSimulator = lazy(() =>
  import('./AlphaTatRecoilSimulator').then((m) => ({ default: m.AlphaTatRecoilSimulator }))
);
const ScRhuph20Simulator = lazy(() =>
  import('./ScRhuph20Simulator').then((m) => ({ default: m.ScRhuph20Simulator }))
);
const FoodFormulationSimulator = lazy(() =>
  import('./FoodFormulationSimulator').then((m) => ({ default: m.FoodFormulationSimulator }))
);

// Domain Packs
const AntimicrobialPtaSimulator = lazy(() =>
  import('./AdvancedSimulatorsPack').then((m) => ({ default: m.AntimicrobialPtaSimulator }))
);
const BlqM3TvcSimulator = lazy(() =>
  import('./AdvancedSimulatorsPack').then((m) => ({ default: m.BlqM3TvcSimulator }))
);
const CnsBbbPetRoSimulator = lazy(() =>
  import('./AdvancedSimulatorsPack').then((m) => ({ default: m.CnsBbbPetRoSimulator }))
);
const CovalentToSimulator = lazy(() =>
  import('./AdvancedSimulatorsPack').then((m) => ({ default: m.CovalentToSimulator }))
);
const FcrnIggQspSimulator = lazy(() =>
  import('./AdvancedSimulatorsPack').then((m) => ({ default: m.FcrnIggQspSimulator }))
);
const LaiFlipFlopSimulator = lazy(() =>
  import('./AdvancedSimulatorsPack').then((m) => ({ default: m.LaiFlipFlopSimulator }))
);
const TgiOsJointSimulator = lazy(() =>
  import('./AdvancedSimulatorsPack').then((m) => ({ default: m.TgiOsJointSimulator }))
);
const TmddQssSinkSimulator = lazy(() =>
  import('./AdvancedSimulatorsPack').then((m) => ({ default: m.TmddQssSinkSimulator }))
);

const DiseaseProgRtteSimulator = lazy(() =>
  import('./PmxMasterySimulatorsPack').then((m) => ({ default: m.DiseaseProgRtteSimulator }))
);
const DOptimalFimSimulator = lazy(() =>
  import('./PmxMasterySimulatorsPack').then((m) => ({ default: m.DOptimalFimSimulator }))
);
const FribergMyeloSimulator = lazy(() =>
  import('./PmxMasterySimulatorsPack').then((m) => ({ default: m.FribergMyeloSimulator }))
);
const MbmaBenchmarkSimulator = lazy(() =>
  import('./PmxMasterySimulatorsPack').then((m) => ({ default: m.MbmaBenchmarkSimulator }))
);

const JointBiomarkerSurvivalSimulator = lazy(() =>
  import('./AdvancedPmxSimulatorsPack').then((m) => ({ default: m.JointBiomarkerSurvivalSimulator }))
);
const LocalPbbmIvptSimulator = lazy(() =>
  import('./AdvancedPmxSimulatorsPack').then((m) => ({ default: m.LocalPbbmIvptSimulator }))
);
const PbpkTdiAutoInductionSimulator = lazy(() =>
  import('./AdvancedPmxSimulatorsPack').then((m) => ({ default: m.PbpkTdiAutoInductionSimulator }))
);
const PopPkGofDiagnosticsSimulator = lazy(() =>
  import('./AdvancedPmxSimulatorsPack').then((m) => ({ default: m.PopPkGofDiagnosticsSimulator }))
);

const McpModDoseFindingSimulator = lazy(() =>
  import('./FrontierPmxSimulatorsPack').then((m) => ({ default: m.McpModDoseFindingSimulator }))
);
const NeonatalOntogenySimulator = lazy(() =>
  import('./FrontierPmxSimulatorsPack').then((m) => ({ default: m.NeonatalOntogenySimulator }))
);
const PulmonaryOipPbbmSimulator = lazy(() =>
  import('./FrontierPmxSimulatorsPack').then((m) => ({ default: m.PulmonaryOipPbbmSimulator }))
);
const VaccinePersistenceSimulator = lazy(() =>
  import('./FrontierPmxSimulatorsPack').then((m) => ({ default: m.VaccinePersistenceSimulator }))
);

const FihSadMadEscalationSimulator = lazy(() =>
  import('./FihFrontierSimulatorsPack').then((m) => ({ default: m.FihSadMadEscalationSimulator }))
);
const FihSafetyMistSimulator = lazy(() =>
  import('./FihFrontierSimulatorsPack').then((m) => ({ default: m.FihSafetyMistSimulator }))
);
const FihStartingDoseSimulator = lazy(() =>
  import('./FihFrontierSimulatorsPack').then((m) => ({ default: m.FihStartingDoseSimulator }))
);
const HumanPkPredictionSimulator = lazy(() =>
  import('./FihFrontierSimulatorsPack').then((m) => ({ default: m.HumanPkPredictionSimulator }))
);

const SimLoadingFallback: React.FC = () => (
  <div className="flex min-h-[220px] items-center justify-center rounded-2xl border border-[#e8eaed] bg-[#f8f9fa] text-xs font-medium text-[#5f6368]">
    {useText()('正在按需加载定量模拟引擎...', 'Loading simulation engine…')}
  </div>
);

// The shared lab shows both examples. Each lesson uses only its own endpoints.
function diseaseView(caseId?: string) {
  return caseId === 'C58' ? 'progression' : caseId === 'C59' ? 'events' : 'both';
}

function renderSimulator(type: SimulatorType, caseId?: string): React.ReactNode {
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
      return <LaiFlipFlopSimulator showDiary={caseId === 'C117'} />;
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
      return <DiseaseProgRtteSimulator view={diseaseView(caseId)} />;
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
  const t = useText();
  const [useCasePreset, setUseCasePreset] = useState<boolean>(Boolean(preset));
  const [resetNonce, setResetNonce] = useState<number>(0);

  // Localized preset labels must not reset a live simulation.
  const presetValues = JSON.stringify(preset?.params);
  useEffect(() => {
    setUseCasePreset(Boolean(presetValues));
    setResetNonce((n) => n + 1);
  }, [type, caseId, presetValues]);

  const activeParams = useCasePreset && preset ? preset.params : undefined;
  const view = type === 'disease_prog_rtte' ? diseaseView(caseId) : 'both';
  const paramEntries = Object.entries(preset?.params ?? {}).filter(([name]) => {
    if (view === 'events') return name === 'effect' || name === 'baseRate';
    if (view === 'progression') return name === 'slope' || name === 'effect';
    return true;
  }).slice(0, 6);

  return (
    <div className="min-w-0 space-y-3 [overflow-wrap:anywhere]">
      {preset && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#a8c7fa] bg-[#f0f4f9] px-4 py-3">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#1967d2]">
              <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" />
              <span>
                {useCasePreset
                  ? t(`已载入本案专属参数：${preset.labelZh}`, `Case settings loaded · ${preset.labelZh}`)
                  : t(`当前处于通用基线模式（可一键切回 ${caseId ?? '本案'} 参数）`, `Using general defaults. Switch back to ${caseId ?? 'this case'} settings at any time.`)}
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
              {t('载入本案参数', 'Load case settings')}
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
              {t('通用默认', 'General defaults')}
            </button>
          </div>
        </div>
      )}

      <SimulatorPresetProvider params={activeParams}>
        <Suspense fallback={<SimLoadingFallback />}>
          <div key={`${type}-${caseId ?? 'sandbox'}-${useCasePreset ? 'preset' : 'def'}-${resetNonce}`}>
            {renderSimulator(type, caseId)}
          </div>
        </Suspense>
      </SimulatorPresetProvider>
    </div>
  );
};
