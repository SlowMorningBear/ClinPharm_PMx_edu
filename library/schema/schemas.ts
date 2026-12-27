import { z } from 'zod';

export const VerificationStatusSchema = z.enum(['DRAFT', 'PENDING_AUDIT', 'VERIFIED']);
export type VerificationStatus = z.infer<typeof VerificationStatusSchema>;

export const ProvenanceTagSchema = z.enum([
  'VERIFIED_FDA_PRECEDENT',
  'OFFICIAL_GUIDANCE',
  'ILLUSTRATIVE_COMPOSITE_SCENARIO',
  'PEER_REVIEWED_METHOD',
]);
export type ProvenanceTag = z.infer<typeof ProvenanceTagSchema>;

export const ModalitySchema = z.enum([
  'Small Molecule',
  'mAb',
  'ADC',
  'BsAb / TCE',
  'Radiopharmaceutical',
  'Oligonucleotide',
  'Cell & Gene Therapy',
]);
export type Modality = z.infer<typeof ModalitySchema>;

export const DevelopmentPhaseSchema = z.enum([
  'Pre-IND / FIH',
  'Phase 1',
  'Phase 1b / 2',
  'Phase 2b / 3',
  'NDA / BLA Filing',
  'Post-Marketing',
]);
export type DevelopmentPhase = z.infer<typeof DevelopmentPhaseSchema>;

export const TherapeuticAreaSchema = z.enum([
  'Oncology',
  'Immunology',
  'CNS',
  'Cardiometabolic',
  'Rare / Genetic',
  'Infectious Disease',
]);
export type TherapeuticArea = z.infer<typeof TherapeuticAreaSchema>;

export const FunctionalGroupSchema = z.enum([
  'Biostatistics',
  'Clinical Operations',
  'Clinical Development (MD)',
  'Preclinical / DMPK / Tox',
  'CMC / Biopharmaceutics',
  'Bioanalytical',
  'Regulatory Affairs / FDA',
  'Commercial / Medical Affairs',
]);
export type FunctionalGroup = z.infer<typeof FunctionalGroupSchema>;

export const SimulatorTypeSchema = z.enum([
  'tce_mabel_sud',
  'optimus_er_tradeoff',
  'adc_multianalyte',
  'rlt_dosimetry',
  'mab_regimen_bridge',
  'ddi_cqtc_lab',
  'cns_aria_sc_bridge',
  'sirna_pkpd_decouple',
  'cart_cellular_kinetics',
  'pediatric_allometry',
  'ada_clearance_impact',
  'organ_impairment_label',
  'protac_degrader_pkpd',
  'alpha_tat_recoil',
  'sc_rhuph20_ni_bridge',
  'food_formulation_rba',
  'antimicrobial_pta',
  'lai_flipflop_tail',
  'tgi_os_joint',
  'tmdd_qss_sink',
  'covalent_to_turnover',
  'fcrn_igg_qsp',
  'cns_bbb_pet_ro',
  'blq_m3_tvc_bias',
]);
export type SimulatorType = z.infer<typeof SimulatorTypeSchema>;

export const CitationSchema = z.object({
  id: z.string().min(2),
  title: z.string().min(4),
  sourceType: z.enum([
    'FDA_GUIDANCE',
    'ICH_GUIDELINE',
    'FDA_REVIEW',
    'USPI_LABEL',
    'PEER_REVIEWED',
  ]),
  publisher: z.string().min(2),
  year: z.number().int().min(1995).max(2027),
  identifier: z.string().optional(),
  url: z.string().url(),
  note: z.string().optional(),
});
export type Citation = z.infer<typeof CitationSchema>;

export const GuidanceSchema = z.object({
  id: z.string().min(2),
  code: z.string().min(2),
  titleEn: z.string().min(4),
  titleZh: z.string().min(2),
  agency: z.enum(['FDA', 'ICH / FDA', 'FDA OCE', 'FDA CBER']),
  status: z.enum(['Final', 'Draft', 'Final Q&A']),
  effectiveDate: z.string().min(4),
  phases: z.array(DevelopmentPhaseSchema).min(1),
  modalities: z.array(ModalitySchema).min(1),
  summaryZh: z.string().min(20),
  keyThresholds: z
    .array(
      z.object({
        metric: z.string(),
        threshold: z.string(),
        implicationZh: z.string(),
      })
    )
    .min(1),
  practicalPitfallsZh: z.array(z.string()).min(1),
  citations: z.array(CitationSchema).min(1),
  verificationStatus: VerificationStatusSchema,
  lastVerified: z.string(),
});
export type Guidance = z.infer<typeof GuidanceSchema>;

export const PrecedentSchema = z.object({
  id: z.string().min(2),
  drugName: z.string().min(2),
  brandName: z.string().min(2),
  sponsor: z.string().min(2),
  applicationNumber: z.string().min(3),
  approvalYear: z.number().int().min(2000).max(2027),
  modality: ModalitySchema,
  therapeuticArea: TherapeuticAreaSchema,
  indication: z.string().min(4),
  approvedRegimen: z.string().min(4),
  provenanceTag: z.literal('VERIFIED_FDA_PRECEDENT'),
  clinicalPharmacologyHighlightsZh: z.array(z.string()).min(2),
  sponsorPositionZh: z.string().min(15),
  fdaChallengeZh: z.string().min(15),
  regulatoryResolutionZh: z.string().min(15),
  pmrOrLabelImpactZh: z.string().min(10),
  keyQuantitativeFacts: z
    .array(
      z.object({
        parameter: z.string(),
        value: z.string(),
        context: z.string(),
      })
    )
    .min(2),
  relatedGuidanceIds: z.array(z.string()),
  citations: z.array(CitationSchema).min(1),
  verificationStatus: VerificationStatusSchema,
  lastVerified: z.string(),
});
export type Precedent = z.infer<typeof PrecedentSchema>;

export const StakeholderPerspectiveSchema = z.object({
  group: FunctionalGroupSchema,
  personaTitle: z.string(),
  quoteEn: z.string(),
  subtextZh: z.string(),
  validConcernZh: z.string(),
  blindSpotZh: z.string(),
});

export const DecisionOptionSchema = z.object({
  id: z.string(),
  label: z.string(),
  summaryZh: z.string(),
  verdict: z.enum(['OPTIMAL', 'SUBOPTIMAL', 'HIGH_RISK']),
  regulatoryRiskZh: z.string(),
  scientificCritiqueZh: z.string(),
  crossFunctionalImpactZh: z.string(),
});

export const FormulaBlockSchema = z.object({
  title: z.string(),
  latex: z.string(),
  variablesZh: z.array(z.string()).min(1),
  interpretationZh: z.string(),
});

export const CodeSnippetSchema = z.object({
  language: z.enum(['NONMEM', 'mrgsolve (R)', 'R (nlme/lme4)', 'Python']),
  title: z.string(),
  purposeZh: z.string(),
  code: z.string().min(20),
});

export const CaseModuleSchema = z.object({
  id: z.string().regex(/^C\d{2}$/),
  order: z.number().int().min(1),
  wave: z.number().int().min(1).max(9),
  titleZh: z.string().min(5),
  titleEn: z.string().min(5),
  subtitleZh: z.string().min(10),
  difficulty: z.enum(['Intermediate', 'Advanced', 'Principal']),
  estimatedMinutes: z.number().int().min(10).max(90),
  phases: z.array(DevelopmentPhaseSchema).min(1),
  modality: ModalitySchema,
  therapeuticArea: TherapeuticAreaSchema,
  functionalGroups: z.array(FunctionalGroupSchema).min(2),
  tags: z.array(z.string()).min(3),
  scenarioProvenance: z.literal('ILLUSTRATIVE_COMPOSITE_SCENARIO'),
  scenarioDisclaimerZh: z.string(),
  learningObjectivesZh: z.array(z.string()).min(3),

  // Act 1: Real-World Trigger
  act1Trigger: z.object({
    artifactType: z.enum(['EMAIL', 'FDA_IR', 'TEAM_DECK', 'EOP2_MINUTES']),
    sender: z.string(),
    recipient: z.string(),
    subject: z.string(),
    timestamp: z.string(),
    urgencyTag: z.string(),
    bodyEn: z.string().min(50),
    walkthroughZh: z.string().min(40),
    assetProfile: z
      .array(
        z.object({
          label: z.string(),
          value: z.string(),
        })
      )
      .min(4),
  }),

  // Act 2: Stakeholder Consultation & Strategic Decision
  act2Decision: z.object({
    promptZh: z.string().min(20),
    stakeholders: z.array(StakeholderPerspectiveSchema).min(3),
    options: z.array(DecisionOptionSchema).min(3),
  }),

  // Act 3: Quantitative & Visual Solution Explorer
  act3Quantitative: z.object({
    simulatorType: SimulatorTypeSchema,
    simulatorTitleZh: z.string(),
    guidedExperimentsZh: z
      .array(
        z.object({
          title: z.string(),
          instructionZh: z.string(),
          takeawayZh: z.string(),
        })
      )
      .min(2),
    formulas: z.array(FormulaBlockSchema).min(1),
    codeSnippets: z.array(CodeSnippetSchema).min(1),
  }),

  // Act 4: Regulatory Precedent & Resolution
  act4Resolution: z.object({
    executiveSummaryZh: z.string().min(40),
    stepByStepStrategyZh: z
      .array(
        z.object({
          stepTitle: z.string(),
          detailZh: z.string(),
          deliverable: z.string(),
        })
      )
      .min(3),
    fdaNegotiationDynamicsZh: z.string().min(40),
    relatedPrecedentIds: z.array(z.string()).min(1),
    relatedGuidanceIds: z.array(z.string()).min(1),
  }),

  // Act 5: Cross-Functional Action Playbook
  act5Playbook: z.object({
    talkingPoints: z
      .array(
        z.object({
          group: FunctionalGroupSchema,
          objectiveZh: z.string(),
          whatToSayEn: z.string(),
          whyItWorksZh: z.string(),
          pitfallToAvoidZh: z.string(),
        })
      )
      .min(3),
    workplaceTemplate: z.object({
      title: z.string(),
      templateType: z.string(),
      contentEn: z.string().min(50),
      usageNotesZh: z.string(),
    }),
  }),

  citations: z.array(CitationSchema).min(2),
  verificationStatus: VerificationStatusSchema,
  lastVerified: z.string(),
});
export type CaseModule = z.infer<typeof CaseModuleSchema>;

export const PlaybookSchema = z.object({
  id: z.string().min(2),
  group: FunctionalGroupSchema,
  titleZh: z.string(),
  missionOverlapZh: z.string(),
  commonFrictionPoints: z
    .array(
      z.object({
        conflictZh: z.string(),
        theirIncentiveZh: z.string(),
        cpStrategyZh: z.string(),
        examplePhraseEn: z.string(),
      })
    )
    .min(2),
  sharedDeliverables: z.array(z.string()).min(3),
  goldenRulesZh: z.array(z.string()).min(3),
  verificationStatus: VerificationStatusSchema,
  lastVerified: z.string(),
});
export type Playbook = z.infer<typeof PlaybookSchema>;

export const AuditEntrySchema = z.object({
  itemId: z.string(),
  itemType: z.enum(['GUIDANCE', 'PRECEDENT', 'CASE', 'PLAYBOOK', 'MATH_ENGINE']),
  auditDate: z.string(),
  auditor: z.string(),
  status: VerificationStatusSchema,
  checksPerformed: z.array(z.string()).min(1),
  correctionsMade: z.array(z.string()),
  primarySourcesVerified: z.array(z.string()).min(1),
});

export const VerificationLedgerSchema = z.object({
  schemaVersion: z.string(),
  lastUpdated: z.string(),
  policySummary: z.string(),
  entries: z.array(AuditEntrySchema),
});
export type VerificationLedger = z.infer<typeof VerificationLedgerSchema>;
