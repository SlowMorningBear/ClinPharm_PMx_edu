import type { TrackId } from '../data/curriculumTracks';

export const tracks: Record<TrackId, { shortTitleZh: string; titleZh: string; descriptionZh: string }> = {
  "TRACK_FOUNDATIONS": {
    "shortTitleZh": "Track 0 · Foundations",
    "titleZh": "From noncompartmental analysis to population PK",
    "descriptionZh": "Assess terminal sampling, accumulation and dose proportionality. Explore exposure–response relationships, covariates, drug interactions, bioequivalence and the effects of organ impairment."
  },
  "TRACK_FIH_SM_DMPK": {
    "shortTitleZh": "Track 1 · Small molecules & DMPK",
    "titleZh": "Use nonclinical evidence to select a first-in-human dose",
    "descriptionZh": "Compare NOAEL and MABEL approaches. Examine allometric scaling, aldehyde oxidase, protein binding, hERG inhibition and metabolite safety, then revisit BIA 10-2474."
  },
  "TRACK_FIH_ONC": {
    "shortTitleZh": "Track 2 · Oncology dose escalation",
    "titleZh": "Choose a starting dose and plan dose escalation in oncology",
    "descriptionZh": "Use STD10 and HNSTD to guide first-in-human dosing. Explore accelerated titration, BOIN designs and backfill cohorts in cases involving antibody–drug conjugates, masked antibodies, T-cell engagers and radioligands."
  },
  "TRACK_FIH_BIOLOGICS": {
    "shortTitleZh": "Track 3 · Biologics & specialty therapies",
    "titleZh": "Assess risk using target engagement and nonclinical evidence",
    "descriptionZh": "Study cytokine release, target-mediated drug disposition, surrogate antibodies, Fc engineering, subcutaneous dosing, PET receptor occupancy, TfR1-mediated transport and hollow-fiber infection models."
  },
  "TRACK_FIH_NEXTGEN": {
    "shortTitleZh": "Track 4 · RNA, cell & gene therapies",
    "titleZh": "Plan first-in-human studies for novel therapies and local delivery",
    "descriptionZh": "Compare GalNAc–siRNA, intrathecal antisense oligonucleotides, AAV vectors, CAR T cells and mRNA delivery. Assess local exposure after inhalation or intravitreal injection."
  },
  "TRACK_ONC_OPT": {
    "shortTitleZh": "Track 5 · Oncology dose optimization",
    "titleZh": "Balance efficacy, toxicity and dosing schedules",
    "descriptionZh": "Compare regimens in light of Project Optimus and advisory committee discussions. Relate tumor growth inhibition to survival and evaluate combination therapy and intermittent dosing."
  },
  "TRACK_BIOPHARM": {
    "shortTitleZh": "Track 6 · Formulation & bridging",
    "titleZh": "Assess food effects, bioequivalence and changes in route",
    "descriptionZh": "Examine relative bioavailability, reference-scaled average bioequivalence and in vitro–in vivo correlation (IVIVC). Evaluate absorption enhancers, subcutaneous delivery and inhaled drug models."
  },
  "TRACK_DDI_SAFETY": {
    "shortTitleZh": "Track 7 · Interactions & safety",
    "titleZh": "Evaluate drug interactions, QTc and the effects of organ impairment",
    "descriptionZh": "Assess interactions under ICH M12. Explore radiolabeled mass balance, IV microtracers, time-dependent inhibition, PBPK, transporter biomarkers, QTc and dosing in organ impairment."
  },
  "TRACK_IMMUNO_RARE": {
    "shortTitleZh": "Track 8 · Biologics & rare diseases",
    "titleZh": "Assess immunogenicity and compare therapeutic proteins",
    "descriptionZh": "Explore anti-drug and neutralizing antibodies, FcRn models, biosimilars, TYK2 inhibition and enzyme replacement therapy."
  },
  "TRACK_INFECTIOUS_SP": {
    "shortTitleZh": "Track 9 · Infection & special populations",
    "titleZh": "Set exposure targets and adapt dosing for different populations",
    "descriptionZh": "Examine antimicrobial target attainment, vaccine correlates of protection, flip-flop kinetics, neonatal maturation and labeling in pregnancy and lactation."
  },
  "TRACK_CNS_NEXTGEN": {
    "shortTitleZh": "Track 10 · CNS, RNA therapies & risk management",
    "titleZh": "Interpret long-term responses and manage treatment risks",
    "descriptionZh": "Assess ARIA-E, GalNAc–siRNA, intrathecal antisense agents and neurofilament light chain, anti-PEG antibody responses and risk management for mavacamten."
  },
  "TRACK_PMX_GOV": {
    "shortTitleZh": "Track 11 · Global development & regulatory review",
    "titleZh": "Evaluate models and evidence across regions and populations",
    "descriptionZh": "Handle observations below the limit of quantification and time-varying clearance. Examine multiregional trials, pharmacogenetics, real-world evidence, machine learning and inspection findings."
  },
  "TRACK_PMX_MASTERY": {
    "shortTitleZh": "Track 12 · Advanced modeling",
    "titleZh": "Design studies, diagnose models and quantify uncertainty",
    "descriptionZh": "Practice optimal design, MCP-Mod, adaptive designs and diagnostics for mixture and full covariate models. Test assumptions in cases involving PBPK, joint survival models, virtual bioequivalence, model-based meta-analysis and myelosuppression."
  }
};
