# English clinical terminology and teaching examples

[Course](https://slowmorningbear.github.io/PMx_edu/) · [Maintaining both editions](localization.md) · [Source review](../teaching/source-review.md)

This review compares the English edition with the Chinese course at [0ae29d9](https://github.com/SlowMorningBear/PMx_edu/commit/0ae29d9cb8f7686fb84aef2a398bde07690d0c7d). The unit of comparison is a translated text field at the same source path. A field can contain a title, part of a sentence or several sentences. Totals exclude application controls and original code.

| Material | Fields compared | English fields revised |
| --- | ---: | ---: |
| 118 cases, including teaching notes and simulator exercises | 21,717 | 9,321 |
| 56 guidance documents | 651 | 591 |
| 58 regulatory precedents | 749 | 742 |
| 6 team playbooks | 90 | 43 |
| Review log | 20 | 20 |
| **Total** | **23,227** | **10,717** |

The comparison covered all fields. Editorial work concentrated on scientific meaning, clinical terminology, interpretation of model outputs, study designs, regulatory questions and cited evidence. The team also checked labels, charts, units and explanations across the 40 simulator types. The calculations, answer tolerances and code samples retain their existing values. The English teaching text includes machine-assisted drafts. Long narratives and some alternative responses received automated checks and selective editing. This review does not certify every sentence independently or revalidate every external publication.

## Reading the cases

- A trough is a concentration at the low point of a dosing interval. It does not name an analyte. Both 谷浓 and 谷浓度 need this interpretation. Legitimate references to glutathione, such as conjugation pathways, have a different meaning.
- In an antibody–drug conjugate, distinguish the intact ADC, total antibody and unconjugated payload. In an ADA assay, drug tolerance describes the amount of circulating drug the assay can tolerate. It is distinct from clinical drug resistance.
- Use periods for crossover designs and cycles for repeated courses of treatment. Keep the test and reference products identifiable. A study that replicates only the reference product cannot directly estimate within-subject variance for the test product.
- A draft guidance, an approved label, a sponsor proposal and a simulation assumption carry different weight. Preserve the year, jurisdiction, stage of development and uncertainty. An incorrect choice in a decision exercise may intentionally conflict with the preferred course of action.

## Corrections shared by both languages

The review changed 50 Chinese fields across sixteen cases and updated their English counterparts and source comparison hashes. Case IDs, question revisions, scoring and saved progress are unchanged.

| Case | Reason and interpretation |
| --- | --- |
| C25 | With equal allocation, proportional hazards and a single two-sided 5% test, 435 deaths give about 85.1% power for an HR of 0.75. The Schoenfeld approximation gives 508 deaths for 90% power. Allow separately for multiple populations and interim analyses. |
| C27 | The US fixed-combination rule and the 2013 codevelopment guidance have different scopes. Omitting a monotherapy arm needs justification. A comparison of A+B with A estimates the incremental contribution of B. Also define the synergy metric before interpreting a value of 1. The conventional Loewe combination index and excess over Bliss have different reference values. |
| C29 | Express the starting concentration in conjugated payload equivalents. If this pool is 1,000 times the unconjugated concentration and 0.05% is released and fully detected, the apparent increase is 50%. Starting from intact antibody molarity requires a separate DAR conversion. |
| C30 | NATALEE compared adjuvant ribociclib plus endocrine therapy with endocrine therapy alone. The 0.3% figure for postbaseline QTcF >500 ms comes from US labeling (8 of 2,494 patients on the combination). The hypothetical 400 vs 600 mg comparisons and Ki-67 measurements answer different questions. |
| C37 | Distinguish ravulizumab (C5) from reslizumab (IL-5). Eculizumab is another C5 inhibitor mentioned in the opening example. The spacing intervals and percentage changes in exposure belong to the hypothetical model. The FcRn interaction warning alone cannot establish a safe interval. |
| C43 | The March 2026 US Spinraza label includes the higher-dose regimen studied in DEVOTE. Separate its 50 mg loading doses and 28 mg maintenance doses from the original 12 mg regimen. Keep the CSF removal instructions for tofersen specific to that product. |
| C44 | The 45 to <60 kg cohort must include people below 55 kg and report their results separately to address the stated objective. |
| C56 | Distinguish an ORR target of 40% from a minimum advancement criterion of 35%. With 25 evaluable patients per arm, grade 4 neutropenia ≤15% permits at most three affected patients. If the true incidence is 25%, the probability of three or fewer is 9.62%. That probability alone cannot establish power against an unspecified alternative. |
| C64 | Identify the 2022 FDA IVPT document as draft guidance. Separate the exercise’s pilot size, sampling plan and model assumptions from regulatory expectations. |
| C83 | The Adcetris label reports an approximately 34% increase in MMAE exposure with ketoconazole and a 2.3-fold AUC in the pooled hepatic impairment group. Keep these distinct from the simulated inhibitor and Child–Pugh B effects for ADC-833. |
| C88 | With no target sink, the predicted peak of 375 µg/mL is 52.1% of 720 µg/mL, above the protocol cap of 360 µg/mL. This scenario does not support escalation. Check the AUC limit independently. |
| C96 | With all target free at baseline, a 58% decline in free target leaves 42% of baseline. Dividing by current total target gives an occupancy of 1 − 0.42/1.8 ≈ 76.7%. The reported 91% is inconsistent with those inputs. The separate example with a doubling of total target illustrates how much free target can remain. |
| C104 | The three base cohorts total 40 + 24 + 24 = 88. Two additional crossover recruits would bring the total to 90. Count unique participants and specify whether the crossover reuses participants. |
| C111 | The example breakfast range overlaps the two test meals only partly. A fat contribution below 25% of energy is outside their range. Validate the extrapolation using local PK data. |
| C115 | The panel shows a concentration time course and an assay tolerance limit. It lacks paired free and total drug profiles and repeat assay data. An incurred sample reanalysis result cannot be inferred from this panel. |
| C118 | Pragmatica-Lung studied two marketed agents in combination. Their individual regulatory histories do not establish approval of that combination or justify identical safety collection for a new ADC. The proposed 250-person safety subset is a case assumption that requires justification. |

## Selected primary sources

- [21 CFR 300.50](https://www.ecfr.gov/current/title-21/section-300.50) addresses fixed-combination prescription drugs. [FDA guidance on codevelopment](https://www.fda.gov/regulatory-information/search-fda-guidance-documents/codevelopment-two-or-more-new-investigational-drugs-use-combination) describes the development of two or more new investigational drugs in combination.
- [Kisqali US label, section 5.3](https://www.accessdata.fda.gov/drugsatfda_docs/label/2025/209092Orig1s025%2C209935Orig1s031lbl.pdf) gives the reported QTcF incidence. The [FDA review](https://www.accessdata.fda.gov/drugsatfda_docs/nda/2024/209092s018%2C209935s027MultidisciplineR.pdf) also describes a central ECG analysis with a different denominator. Always specify the data source.
- [FDA prescribing information for Ultomiris, section 12.1](https://www.accessdata.fda.gov/drugsatfda_docs/label/2025/761108s041lbl.pdf) and [FDA review of Cinqair](https://www.accessdata.fda.gov/drugsatfda_docs/nda/2016/761033Orig1s000ChemR.pdf) identify the two different targets.
- [FDA prescribing information for Vyvgart, section 7.1](https://www.accessdata.fda.gov/drugsatfda_docs/label/2024/761195s004%2C761304s003lbl.pdf) describes possible lower exposure to medicines that bind FcRn.
- [Spinraza US label, March 2026](https://www.accessdata.fda.gov/drugsatfda_docs/label/2026/209531s016lbl.pdf) describes both dose regimens and the CSF half-life. [Qalsody US label, April 2023](https://www.accessdata.fda.gov/drugsatfda_docs/label/2023/215887s000lbl.pdf) specifies the volume to remove before administration.
- [FDA draft guidance on IVPT studies for topical products submitted in ANDAs](https://www.fda.gov/media/162475/download) provides the study design context for C64.
- [FDA prescribing information for Adcetris, section 12.3](https://www.accessdata.fda.gov/drugsatfda_docs/label/2025/125388Orig1s108lbl.pdf#page=38) reports the separate interaction and organ impairment results.
- [SWOG S2302 Pragmatica-Lung FAQ](https://www.swog.org/sites/default/files/docs/2023-08/S2302%20PRAGMATICA-LUNG%20FAQ-20230824.pdf) describes the drugs and research question in C118. [ICH E19](https://www.fda.gov/regulatory-information/search-fda-guidance-documents/e19-selective-approach-safety-data-collection-specific-late-stage-pre-approval-or-post-approval) sets out considerations for selective safety data collection in specific late-stage trials.

## Repeating the review

Run `npm run validate:library` and `npx vitest run tests/englishContent.test.ts tests/englishClinicalTerminology.test.ts`. The tests check source alignment, selected drug names, trough terminology, dose units, citation identifiers, investigational drug codes, graded choices, code and numerical examples. C25 integrates the two normal tails. C56 uses an exact binomial sum. C88 compares the predicted peak with the protocol limit. C96 checks occupancy against current total target. For a change to a translated field, read the entire source and its English rendering together and check which population, arm and time point each number describes. The presence of a number in both paragraphs cannot establish that relationship.

Follow the [release checks](localization.md#changing-a-lesson) for both languages. Test an unanswered question, a selected option, graded feedback, an edited simulator and an unfinished worksheet. The language switch should preserve the URL, selection, score, readings and draft. Avoid converting learner-entered text or changing the shared progress keys.
