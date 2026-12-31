import type { TrackId } from '../data/curriculumTracks';

export const tracks: Record<TrackId, { shortTitleZh: string; titleZh: string; descriptionZh: string }> = {
  "TRACK_FOUNDATIONS": {
    "shortTitleZh": "Track 0 · Foundations",
    "titleZh": "From noncompartmental analysis to population PK",
    "descriptionZh": "Work through terminal sampling, accumulation, dose proportionality, exposure–response, covariate selection, drug interactions, bioequivalence and organ impairment."
  },
  "TRACK_FIH_SM_DMPK": {
    "shortTitleZh": "Track 1 · Small molecules & DMPK",
    "titleZh": "Translate preclinical evidence into first-in-human doses",
    "descriptionZh": "Compare NOAEL and MABEL approaches. Examine allometric scaling, aldehyde oxidase, protein binding, hERG and metabolite safety, then revisit BIA 10-2474."
  },
  "TRACK_FIH_ONC": {
    "shortTitleZh": "Track 2 · Oncology dose escalation",
    "titleZh": "Select starting doses and guide escalation in oncology",
    "descriptionZh": "Connect STD10 and HNSTD to first-in-human decisions. Explore accelerated titration, BOIN, antibody–drug conjugates, masked antibodies, T-cell engagers, radioligands and backfill."
  },
  "TRACK_FIH_BIOLOGICS": {
    "shortTitleZh": "Track 3 · Biologics & specialty drugs",
    "titleZh": "Use target engagement and nonclinical evidence to manage risk",
    "descriptionZh": "Study cytokine release, target-mediated drug disposition, surrogate antibodies, Fc engineering, subcutaneous dosing, PET receptor occupancy, TfR1 and hollow-fiber infection models."
  },
  "TRACK_FIH_NEXTGEN": {
    "shortTitleZh": "Track 4 · Advanced therapies",
    "titleZh": "Bridge nucleic acid, cell, gene and local therapies into humans",
    "descriptionZh": "Explore GalNAc–siRNA, intrathecal antisense delivery, cerebrospinal fluid scaling, AAV neutralization, CAR T cells, mRNA delivery, inhaled drugs and intravitreal dosing."
  },
  "TRACK_ONC_OPT": {
    "shortTitleZh": "Track 5 · Oncology dose optimization",
    "titleZh": "Balance efficacy, toxicity and treatment schedules",
    "descriptionZh": "Compare candidate regimens in the context of Project Optimus and advisory committee discussions. Relate tumor growth inhibition to survival and explore combination and intermittent dosing."
  },
  "TRACK_BIOPHARM": {
    "shortTitleZh": "Track 6 · Formulation & bridging",
    "titleZh": "Assess food effects, bioequivalence and changes in route",
    "descriptionZh": "Compare food effects, relative bioavailability, reference-scaled average bioequivalence, IVIVC, absorption enhancers, subcutaneous delivery and inhaled drug models."
  },
  "TRACK_DDI_SAFETY": {
    "shortTitleZh": "Track 7 · Interactions & safety",
    "titleZh": "Evaluate drug interactions, disposition, QTc and organ impairment",
    "descriptionZh": "Apply ICH M12. Explore radiolabeled mass balance, IV microtracers, time-dependent inhibition, PBPK, transporter biomarkers, QTc and dosing in organ impairment."
  },
  "TRACK_IMMUNO_RARE": {
    "shortTitleZh": "Track 8 · Biologics & rare diseases",
    "titleZh": "Model immunogenicity and compare therapeutic proteins",
    "descriptionZh": "Explore anti-drug and neutralizing antibodies, FcRn models, biosimilars, TYK2 inhibition and enzyme replacement."
  },
  "TRACK_INFECTIOUS_SP": {
    "shortTitleZh": "Track 9 · Infection & special populations",
    "titleZh": "Set exposure targets and adapt dosing for vulnerable groups",
    "descriptionZh": "Examine antimicrobial target attainment, vaccine correlates of protection, flip-flop kinetics, neonatal maturation and labeling in pregnancy and lactation."
  },
  "TRACK_CNS_NEXTGEN": {
    "shortTitleZh": "Track 10 · CNS, RNA therapies & REMS",
    "titleZh": "Interpret long-term responses and manage treatment risks",
    "descriptionZh": "Assess ARIA-E, GalNAc–siRNA, intrathecal antisense agents and neurofilament light, anti-PEG responses and risk management for mavacamten."
  },
  "TRACK_PMX_GOV": {
    "shortTitleZh": "Track 11 · Global strategy & oversight",
    "titleZh": "Evaluate models and evidence across regions and populations",
    "descriptionZh": "Address below-quantification data, time-varying clearance, multiregional trials, pharmacogenetics, real-world evidence, machine learning and inspection findings."
  },
  "TRACK_PMX_MASTERY": {
    "shortTitleZh": "Track 12 · Advanced modeling",
    "titleZh": "Design studies, diagnose models and quantify uncertainty",
    "descriptionZh": "Practice MCP-Mod, adaptive sample size re-estimation, model diagnostics, mixture and full covariate models, PBPK, joint survival models, virtual bioequivalence, model-based meta-analysis, myelosuppression and optimal design."
  }
};
