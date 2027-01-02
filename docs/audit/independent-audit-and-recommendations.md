# Independent Scientific, Mathematical & Bilingual Audit and Remediation Recommendations

[中文版](independent-audit-and-recommendations.zh-CN.md) · [Documentation](../README.md)

> **Audit Scope & Status:** Read-only independent clinical pharmacology, pharmacometrics, and EN/ZH bilingual review of `SlowMorningBear/ClinPharm_PMx_edu` audited at commit `2a3ae6f` (`main`) and live production site `https://slowmorningbear.github.io/ClinPharm_PMx_edu/`. **No source code, model equations, or library content were modified in this commit**—this document records verified findings, exact file/line/key coordinates, quantitative impact, and concrete remediation specifications for subsequent implementation.

---

## 1. Executive Summary

`ClinPharm_PMx_edu` demonstrates unusually strong engineering discipline, verification rigor, and regulatory transparency:
- **1,147/1,148** Vitest unit tests pass across **65** test files (the single skipped test is `tests/courseArtifacts.test.ts:169` when `scikit-learn` is absent).
- **93/93** Python-vs-TypeScript numerical cross-checks (`scripts/verify_math_models.py`), `scripts/check_display_sweeps.ts` (`C05` 22,680 regimens, `C06` 18,900 curves, `C10` 1,452 weight points), and **6/6** population/NONMEM statistical tests (`npm run verify:nonmem`) pass.
- **191/191 (100%)** unique PubMed PMIDs verified live via NCBI E-utilities (0 fabricated or dead PMIDs; 0 malformed URLs).
- **2026 FDA/ICH regulatory dates & statuses** verified accurate (ICH M15 Final June 2026, ICH E14/S7B Q&A R1 Oct 2026, FDA Hepatic Impairment Draft Sep 2026 Docket `FDA-2026-D-8693`, FDA Food-Effect May 2026, FDA Statistical Approaches to Establishing Bioequivalence May 2026).
- **Live Headless Chrome production audit** across 13 English routes and 5 Chinese routes showed **0 console/page errors** and **0 leaked CJK characters** in English UI/library views (`21,835` EN–ZH case pairs checked).

However, first-principles pharmacometrics review and paired bilingual clinical-pharmacology auditing identified **5 Major scientific/modeling defects** (invisible to internal arithmetic checks because UI formulas mirror the engine equations), **5 Minor numerical/UI defects**, **several concentrated EN clinical-pharmacology terminology mistranslations** (primarily in `programDossier`), and **4 stale evidence version pins** (`C12`, `C23`, `C33`, `C112`).

---

## 2. Scientific, Pharmacometric & Mathematical Findings (Detailed Modification Specs)

### 2.1 MAJOR Findings (P0 Priority)

#### MAJOR-1 · C12 Organ Impairment: Inverted Protein-Binding (`fu`) Feedback for Low-Extraction / Oral Drugs
- **Exact Locations:**
  - `web/src/engine/pkpd/biologicsSpecialPop.ts:512-516` (`evaluateOrganImpairmentLabeling`)
  - `web/src/components/simulators/OrganImpairmentSimulator.tsx:142`
- **Root Cause:**
  The engine holds total clearance independent of `fu` (`totalAucRatio = 1 / Math.max(feRenal * r + (1 - feRenal) * h, 0.1)`) and then multiplies by `fu_imp / fu_norm` to compute `unboundAucRatio = totalAucRatio * sc.fuRatio`. The inline comment at line 515 asserts:
  `// For low-extraction drugs, CLu = CL / fu => AUCu_ratio = Total_AUC_ratio * (fu_imp / fu_norm)`
- **Why Scientifically Incorrect:**
  While $\text{AUC}_u = f_u \cdot \text{AUC}_{\text{total}}$ always holds algebraically for *measured* total AUC, under forward mechanistic prediction for **low-extraction drugs and all oral drugs** (well-stirred model $\text{CL}/F = f_u \cdot \text{CL}_{\text{int}}$), total clearance scales **proportionally with `fu`**. When hypoalbuminemia raises `fu` (`fuRatio > 1`) while intrinsic clearance decreases (`clIntRetain < 1`):
  - True low-ER total exposure ratio: $\text{AUC}_{\text{total,ratio}} = \frac{1}{f_{u,\text{ratio}} \cdot \text{CL}_{\text{int,retain}}}$
  - True low-ER unbound exposure ratio: $\text{AUC}_{u,\text{ratio}} = \frac{1}{\text{CL}_{\text{int,retain}}}$ (unaffected by an isolated `fu` shift)
  - Holding `CL_total` invariant to `fu` applies only to **high-extraction IV** drugs ($\text{CL} \approx Q_H$).
- **Verified Numerical Impact:**
  At `fe = 0.2`, `fuNormal = 0.05`, `fuImpaired = 0.10` (`2×`), Child-Pugh C (`h = 0.25, r = 0.95`, `clIntRetain = 0.39`), the current model computes `Total AUC = 2.56×` and **`Unbound AUC = 5.13×`** (double-counting hypoalbuminemia), whereas true low-ER oral pharmacology gives **`Total AUC = 1.28×`** and **`Unbound AUC = 2.56×`** (the classic Benet & Hoener 2002 clinical trap where *total* AUC looks benign while *unbound* AUC still doubles).
- **Recommended Modification:**
  1. Refactor `evaluateOrganImpairmentLabeling` to model low-extraction / oral drugs by default: set `unboundAucRatio = 1 / clIntRetain` and `totalAucRatio = unboundAucRatio / fuRatio` (so rising `fu` masks total AUC while unbound AUC accurately tracks intrinsic clearance loss).
  2. Optionally add a toggle (`Low-ER Oral` vs `High-ER IV`) if demonstrating both regimes.
  3. Update `OrganImpairmentSimulator.tsx` (`PlotMath`), `scripts/verify_math_models.py`, and `tests/pkpdEngine.test.ts` accordingly.

---

#### MAJOR-2 · C37 FIH Starting Dose Translator: Double-Penalized Human `EC20`, Contradictory Branch Rule, and >10× Biologic MABEL Underestimation
- **Exact Locations:**
  - `web/src/engine/pkpd/frontierAndFih.ts:497-520` (`evaluateFihStartingDose`)
  - `web/src/components/simulators/FihFrontierSimulatorsPack.tsx:37, 108, 156`
- **Root Causes:**
  1. **Double-penalization & internal contradiction:** Slider `humanEc20_nM` is explicitly labeled *Human in vitro EC20 for MABEL* (`default = 2.0 nM`), yet line 500 divides it by `humanVsToxAffinityRatio` (`r`, `default = 4.0`):
     `const effConc_nM = input.humanEc20_nM / Math.max(input.humanVsToxAffinityRatio, 0.1);`
     A human-vs-animal affinity gap invalidates the *animal NOAEL*, not an already-human in vitro `EC20`. Worse, `PlotMath` (`FihFrontierSimulatorsPack.tsx:156`) instructs users *"Set r = 1 if EC20 already reflects species differences"*, but setting `r = 1` **silently disables** the `ONCOLOGY_ICH_S9` MABEL override at line 510 (`if (input.humanVsToxAffinityRatio >= 3 && mabelDose_mg * 2.0 < ichS9Dose_mg)`).
  2. **12.5× biologic MABEL underestimation:** Line 502 computes `mabelDose_mg = conc_mgL * predHumanCl_Lhr * 24` (a 24-hour maintenance replacement dose) instead of an initial central-volume loading dose $C^* \cdot V_1$ (as properly implemented in C01 `simulateTceMabel`). In `HIGH_RISK_BIOLOGIC` mode for a 150 kDa mAb (`CL = 0.01 L/h`, `V1 = 3.0 L`, `EC20 = 0.1 nM`, `r = 1`), `C* × CL × 24` yields **`3.6 µg`** vs standard EMA $C_{\max}$-anchored $C^* \cdot V_1 =$ **`45.0 µg`** (**12.5× lower**).
- **Recommended Modification:**
  1. Remove the division of `humanEc20_nM` by `humanVsToxAffinityRatio`; use `humanVsToxAffinityRatio` strictly to flag nonclinical-species relevance warnings and trigger the MABEL override rule (`r >= 3` or `mabelDose_mg < 0.5 * ichS9Dose_mg`).
  2. Add central volume `V1_L` (e.g., default `3.0 L` for `HIGH_RISK_BIOLOGIC` / IV mAb) and compute biologic MABEL as `C_MABEL * V1 / F` (consistent with C01), clearly separating initial `Cmax`-based MABEL from steady-state `Cavg`-based small-molecule maintenance exposure.
  3. Update `PlotMath`, `verify_math_models.py`, and unit tests.

---

#### MAJOR-3 · Campaign Stage 3 PopPK Lab: Constant Scalar Multiplier on Clearance Confounders Causes Severe `CWRES vs Time` Artifacts
- **Exact Locations:**
  - `web/src/engine/campaignEngine.ts:897-898` (`generateCampaignAsset`)
  - `web/src/engine/campaignEngine.ts:1718-1740` (`evaluateStage3PopPkLab`)
  - `web/src/components/CampaignMath.tsx:54-56`
- **Root Cause:**
  During virtual data generation (`L897-898`), clearance confounders (`METABOLIC_OR_ADA_CL_SHIFT`, `WEIGHT_OR_RENAL_CL_SHIFT`, `NONLINEAR_SAT_OR_TMDD`) scale `trueCl /= mag` inside the compartmental solver `evalConc(t, trueCl, trueV, fMult)`. Because early samples (`t = 1 h`) are controlled by `V` (and `ka`), $C_{\text{true}}(1)/C_{\text{base}}(1) \approx 1.0$, diverging only at later times. However, `evaluateStage3PopPkLab` (`L1720-1723`) applies a time-invariant scalar (`predNew *= multB / multC`) across all timepoints instead of re-evaluating `evalConc` with the adjusted clearance.
- **Verified Numerical Impact:**
  - In `CD3_TCE` (`CL = 0.03 L/h`, `V = 5.0 L`, `t = [1, 24, 168, 336] h`) with Cohort C ADA (`mag = 0.60`), selecting the **correct** covariate pushes `t = 1 h` `CWRES` from `-0.01` to **`+2.36`** (outside `±2`!) and `t = 24 h` to `+1.84`, while `t = 336 h` stays `-2.02`. Sum of squared residuals $\sum r^2$ **worsens** (`10.14 → 13.32` per subject; `+47.7` across 15 subjects); `ΔOFV` drops (`-13.96`) solely because scaling `predNew` down by `0.60×` artificially shrinks the log-variance term $\ln((0.28 \cdot \text{predNew})^2)$ by `-61.4`.
  - In `TOPO1_ADC` with CYP/UGT inhibition (`mag = 1.55`), selecting the correct covariate shifts `t = 1 h` `CWRES` from `+0.01` to **`-1.26`**.
- **Recommended Modification:**
  1. For bioavailability/assay confounders (`FORMULATION_SHIFT`, `FOOD_EFFECT_FED`, `BIOANALYTICAL_ASSAY_DRIFT`), scalar multiplication on `pred` is exact.
  2. For clearance confounders (`METABOLIC_OR_ADA_CL_SHIFT`, `WEIGHT_OR_RENAL_CL_SHIFT`, `NONLINEAR_SAT_OR_TMDD`), re-evaluate the compartmental concentration function `evalConc(t, clAdjusted, vBase, fAdjusted)` per observation in `evaluateStage3PopPkLab` so `CWRES` collapses cleanly around `0` across all timepoints (`t = 1 h` through `t = 336 h`).
  3. Update `CampaignMath.tsx` to reflect exact compartmental re-evaluation for CL covariates.

---

#### MAJOR-4 · Campaign Stage 3 `matchesCause`: Body-Weight Allometry Silently Solves Pure Renal / ICU ARC Confounders
- **Exact Location:** `web/src/engine/campaignEngine.ts:1671-1672` (`matchesCause`)
- **Root Cause:**
  ```ts
  case 'WEIGHT_OR_RENAL_CL_SHIFT':
    return spec.includeRenalOrWeightCl || spec.includeWtAllometry;
  ```
- **Impact:** Checking generic body-weight allometry (`includeWtAllometry`) silently satisfies `WEIGHT_OR_RENAL_CL_SHIFT` and applies the full renal multiplier without selecting `includeRenalOrWeightCl`. In `ANTIMICROBIAL_PKPD`, Cohort B has normal body weight (`60–88 kg`) with ICU Augmented Renal Clearance (`eGFR 146 mL/min`), yet body-weight allometry falsely resolves ICU ARC.
- **Recommended Modification:**
  Split `WEIGHT_OR_RENAL_CL_SHIFT` into distinct `RENAL_CL_SHIFT` (matched only by `spec.includeRenalOrWeightCl`, renamed `includeRenalCl`) and `WEIGHT_CL_SHIFT` (matched by `spec.includeWtAllometry`), or require `spec.includeRenalOrWeightCl` whenever the cohort's eGFR/CLcr clue is flagged.

---

#### MAJOR-5 · C13 PROTAC Degrader: Dead `cooperativityAlpha` Slider & Incorrect `√α` Scaling Statement
- **Exact Locations:**
  - `web/src/engine/pkpd/biologicsSpecialPop.ts:592-596` (`simulateProtacDegrader`)
  - `web/src/components/simulators/ProtacDegraderSimulator.tsx:94-101, 198`
- **Root Causes:**
  1. `input.cooperativityAlpha` (slider `1–20`) is completely unread inside `simulateProtacDegrader`—adjusting it produces zero change in any curve or KPI.
  2. Both the UI note (`L99-100`) and `PlotMath` (`L198`) claim ternary complex signal scales by **`√α`**, whereas in non-depleting ternary equilibrium $[PDE] = \frac{\alpha [P][E] C}{(K_T + C)(K_E + C)}$ (Douglass et al. 2013, *JACS*), ternary complex formation scales **linearly with `α`** (and under ligand-depletion / saturable Michaelis kinetics, higher `α` raises $E_{\max,\text{deg}}$ and widens the active plateau before the hook downturn).
- **Recommended Modification:**
  1. Wire `cooperativityAlpha` directly into the ternary complex formation term in `simulateProtacDegrader` (e.g., saturable catalytic rate $k_{\text{deg,cat}}(C) = \frac{k_{\max} \cdot \alpha \cdot \tilde{T}(C)}{K_{\text{ternary}} + \alpha \cdot \tilde{T}(C)}$ where $\tilde{T}(C) = \frac{C/K_T}{(1 + C/K_T)(1 + C/K_E)}$), so increasing `α` visibly widens the therapeutic window and deepens degradation before hook self-inhibition.
  2. Correct the scaling statement in `ProtacDegraderSimulator.tsx` and `PlotMath` from `√α` to linear `α` (or saturable `α·T / (K + α·T)`).

---

### 2.2 MINOR Scientific, Numerical & UI Boundary Findings (P2 Priority)

| ID | Exact Location | Confirmed Issue | Recommended Fix |
| --- | --- | --- | --- |
| **MINOR-1** | `web/src/engine/campaignEngine.ts:747-783` | For `ALPHA_RLT` (`MBq`), Stage 1 `glpToxTable` falls into the generic `else` branch and prints mass doses (`15/45 mg/kg`) and `µg·h/mL` TK exposures incompatible with picomolar Ac-225 radiopharmaceuticals. | Add a dedicated `ALPHA_RLT` branch reporting activity doses (`MBq/kg` or `kBq/kg`) and absorbed organ doses (`Gy(RBE)`) for kidneys, red marrow, and salivary glands. |
| **MINOR-2** | `web/src/engine/pmxClinicEngine.ts:399-410, 446-457` | `QC-03` states `expectedTHalf_hr: 14.5`, while its last 3 points `(8h,570), (12h,472), (24h,305)` give `t1/2 = 18.0 h` (12→24 h alone = `19.1 h`). `QC-04` (`150 mg` IV) states `expectedClOverF_Lhr: 6.2`, while its clean data `(1h,1810)…(24h,432)` (`t1/2 = 11.2 h`) correspond to true `CL ≈ 4.82 L/h` (`computeRowNca = 5.17 L/h`, ~28% discrepancy). | Harmonize `expectedTHalf_hr` / `expectedClOverF_Lhr` (or adjust synthetic concentrations slightly) so expected values match `computeRowNca` within `<5%`. |
| **MINOR-3** | `web/src/engine/campaignEngine.ts:2640-2678` | Latent gap in Stage 6 DDI for `0.10 ≤ fm < 0.45`: `PBPK_WAIVER_ONLY` misses both `isPureBiologic` (`<0.1`) and `highFm` (`>=0.45`), falling into `else` (`DEFER_TO_PMR`, `-16 regTrust`, 2 PMRs)—more punitive than `highFm` (`-10`, 1 PMR). | Add an explicit `else if (dec.ddiStrategy === 'PBPK_WAIVER_ONLY')` branch for moderate `fm ∈ [0.10, 0.45)` reflecting ICH M12 PBPK-supported waiver suitability. |
| **MINOR-4** | `web/src/components/simulators/DdiCqtcLabSimulator.tsx:316` & `ScRhuph20Simulator.tsx:117` | Hardcoded axis bounds clip valid slider extremes: C-QTc `domain={[-5, 20]}` clips `upper90 = 40.8 ms`; SC bridging `domain={[0, 2.5]}` clips GMR bars reaching `5.0` / `5.6`. | Replace fixed maxima with dynamic upper bounds (e.g., `Math.max(20, Math.ceil(maxUpper90 * 1.15))` and `Math.max(2.5, Math.ceil(maxGmr * 1.15))`). |
| **MINOR-5** | `web/src/engine/pkpd/bridgingSpecialtyPkpd.ts:450-464` | `simulateCovalentTargetOccupancy` initializes `troughOcc = 100`, `troughPlasma = 0` and only updates at `hr === 96` when `s % tauSteps === 0`; any non-divisor of `96` (e.g. `18 h` or `36 h`) silently returns `100%` / `0 nM`. | Record trough at the last complete dosing boundary `<= 96 h` (`lastDoseStep = Math.floor(steps / tauSteps) * tauSteps`). |
| **MINOR-6** | `web/src/components/simulators/FihFrontierSimulatorsPack.tsx:444-445` | Missing space before `Q{tau}` when `β = 1`, rendering `. AtQ24H` in English. | Insert a trailing space: `'. At '` + `` `Q${tau}H` ``. |

---

## 3. Bilingual (EN ↔ ZH) Accuracy, Terminology & Alignment Audit

### 3.1 Verified Bilingual Strengths
- **0 CJK characters leaked** across all `21,835` EN case strings, 56 guidances, 58 precedents, 6 playbooks, and 13 live English web routes.
- **0 high-stakes numeric or unit-magnitude errors** across `keyQuantitativeFacts`, `keyThresholds`, `formulas`, and `simulatorPreset`.
- **0 option verdict spoilers** and optimal index distribution is maximally balanced (`A:30 / B:30 / C:29 / D:29` for Act 2 main decisions; `157 / 158 / 157` for 472 mini-decisions).
- `README.md` and `README.zh-CN.md` have 100% metric alignment across all 24 reported counts.

### 3.2 High-Priority Clinical Pharmacology Terminology Mistranslations (P0)

All items below occur primarily inside `library/english/cases/*.json` (`programDossier` fields), plus one dual-language error in `C92`:

#### A. Critical Bioanalytical Mistranslation (Both ZH & EN — 1 Case)
- **File:** `library/cases/C92-fih-soluble-target-total-vs-free-mab.json` & `library/english/cases/C92.json`
- **Key:** `programDossier.lifecycleIssues.0.crossFunctionalAlignmentZh`
- **Current ZH:** `生物分析在 Cohort 3 样本检测前完成非竞争配对抗体替换及全浓度耐药性验证闭环。`
- **Current EN:** `Bioanalysis completes non-competitive paired antibody replacement and full-concentration drug resistance verification closed-loop before Cohort 3 sample testing.`
- **Fix:** Replace `耐药性验证闭环` → **`药物耐受性 / 靶点耐受性验证`** (ZH) and `drug resistance verification closed-loop` → **`drug-tolerance and target-interference validation`** (EN). (*Drug resistance* refers to oncology/microbial resistance, not bioanalytical ligand-binding assay tolerance.)

#### B. `organ/liver/kidney damage` Instead of FDA `organ/hepatic/renal impairment` (11 Confirmed Instances)
*(Excludes `C14`, `C45`, and `C81`, where "damage" accurately describes toxicity/injury.)*
- `C02` · `programDossier.lifecycleIssues.3.quantitativeDesignSpecZh` (`PopPK organ damage analysis pool` → `PopPK organ impairment analysis pool`)
- `C06` · `act2Decision.stakeholders.1.blindSpotZh` (`Organ damage` → `Organ impairment`)
- `C06` · `programDossier.lifecycleIssues.2.modelingLeverage.questionAnsweredZh` (`and organ damage` → `and organ impairment`)
- `C08` · `programDossier.lifecycleIssues.2.modelingLeverage.clinicalBurdenSavedZh` (`closed-loop organ damage label ... make-up organ damage test-retest study` → `definitive organ impairment labeling ... repeat organ impairment study`)
- `C112` · `programDossier.lifecycleIssues.3.provenanceBasisZh` (`composite organ damage` → `combined organ impairment`)
- `C112` · `programDossier.middStrategyMatrix.2.dataInputsAndAssumptionsZh` (`each organ damage bracket` → `each organ impairment category`)
- `C44` · `programDossier.lifecycleIssues.0.miniDecision.options.2.rationaleZh` (`liver damage amplification` → `hepatic impairment amplification`)
- `C48` · `programDossier.lifecycleIssues.3.miniDecision.options.2.label` (`severe organ damage` → `severe organ impairment`)
- `C49` · `programDossier.lifecycleIssues.3.downstreamCascadeZh` (`organ damage-free labeling` → `no-dose-adjustment organ impairment labeling`)
- `C72` · `programDossier.lifecycleIssues.3.quantitativeDesignSpecZh` (`organ damage studies` → `organ impairment studies`)
- `C72` · `programDossier.middStrategyMatrix.2.decisionQuestionZh` (`hypoalbuminemia, organ damage` → `hypoalbuminemia, organ impairment`)

#### C. `intermediate inhibitor/inducer` Instead of FDA/ICH M12 `moderate inhibitor/inducer` (8 Confirmed Instances)
- `C03` · `programDossier.middStrategyMatrix.1.clinicalBurdenReducedZh`
- `C06` · `programDossier.lifecycleIssues.1.modelingLeverage.clinicalBurdenSavedZh`
- `C12` · `programDossier.lifecycleIssues.3.modelingLeverage.questionAnsweredZh`
- `C13` · `programDossier.middStrategyMatrix.1.clinicalBurdenReducedZh`
- `C16` · `programDossier.lifecycleIssues.2.crossFunctionalAlignmentZh`
- `C26` · `programDossier.lifecycleIssues.2.crossFunctionalAlignmentZh`
- `C41` · `programDossier.middStrategyMatrix.1.clinicalBurdenReducedZh`
- `C110` · `programDossier.middStrategyMatrix.0.decisionQuestionZh`
- **Fix:** Replace `intermediate inhibitor(s)/inducer(s)` → **`moderate inhibitor(s)/inducer(s)`**.

#### D. `weak / slow / fast metabolizer` Instead of CPIC/FDA `poor / rapid / ultrarapid metabolizer` (14 Confirmed Instances)
- `C18` · `act2Decision.stakeholders.1.blindSpotZh`, `programDossier.lifecycleIssues.0.modelingLeverage.questionAnsweredZh`, `programDossier.lifecycleIssues.3.modelingLeverage.clinicalBurdenSavedZh` (`UGT1A1 weak metabolizer` → **`UGT1A1 poor metabolizer`**)
- `C29` · `programDossier.lifecycleIssues.2.modelingLeverage.questionAnsweredZh`, `.residualRiskZh`, `.quantitativeDesignSpecZh`, `regulatoryPushbackQA.2.rebuttalStrategyZh` (`slow metabolizer` → **`poor metabolizer`**)
- `C61` · `programDossier.lifecycleIssues.3.miniDecision.options.2.rationaleZh` (`slow metabolizers` → **`poor metabolizers`**)
- `C70` · `programDossier.lifecycleIssues.3.triggerContextZh`, `.downstreamCascadeZh`, `.miniDecision.options.1.rationaleZh` (`CYP2C9*3/*3 slow metabolizer` → **`CYP2C9*3/*3 poor metabolizer`**)
- `C74` · `programDossier.lifecycleIssues.2.triggerContextZh` (`slow metabolizers` → **`poor metabolizers`**)
- `C107` · `programDossier.regulatoryPushbackQA.0.reviewerConcernZh` (`slow metabolizers` → **`poor metabolizers`**)
- `C108` · `programDossier.lifecycleIssues.2.triggerContextZh` (`fast metabolizers` → **`rapid / ultrarapid metabolizers`**)

### 3.3 Medium-Priority EN/ZH Style, Alignment & Structural Recommendations (P1)

1. **Regulatory Idiom (`exemption` → `waiver`, 133 instances across `programDossier`):** Replace literal calques (`TQT study exempted based on`, `PBPK exemption`, `exempt independent renal impairment studies`) with idiomatic FDA regulatory prose (`waive / waived / waiver`, e.g., *TQT waiver*, *waive dedicated moderate-inhibitor DDI studies*).
2. **Literal Machine-Translation Calques (15+ instances):** Replace `closed-loop` (`C08`, `C23`, `C24`, `C33`, `C52`, `C87`, `C92`, `C93`, `C98`, `C104`), `make-up organ damage test-retest study` (`C08`), `intraocular clearance speed` (`C36` → `intraocular clearance`), and `toxic side effects` (`C44`, `C83` → `adverse events / toxicities`).
3. **English Main-Decision Option Length Bias (`+18.5%`):**
   - ZH `act2Decision.options` (label + summary): `OPTIMAL` averages `149.9` chars vs distractors `159.1` chars (unbiased).
   - EN `act2Decision.options`: `OPTIMAL` averages **`411.5` chars** vs distractors **`347.3` chars** (`+18.5%` longer). Tightening verbose EN `OPTIMAL` summaries or enriching overly brief EN distractors will eliminate this subtle test-taking cue.
4. **EN ↔ ZH Content / Tone Drift:**
   - `C18` `act1Trigger.walkthroughZh`: restore `SN-38` in English to match ZH (`属于 SN-38 类拓扑异构酶 I 抑制剂`).
   - `C20` `act2Decision.stakeholders.1.blindSpotZh`: align English tone with the revised cautious Chinese text (remove legacy absolute `"100% pure simulation..."` phrasing).
   - Reconcile minor specificity differences in `programDossier.lifecycleIssues.*.titleZh` between ZH and EN across `C17`, `C22`, `C25`, `C27`, `C101`, `C106`, `C107`.
5. **English Instructor Guides Referencing Chinese-Only Offline Forms:**
   - `docs/teaching/double-review.md` (lines 61, 68) and `docs/teaching/foundations-assessment.md` (lines 28–30) contain 64 CJK characters instructing English users to click Chinese button labels (`导出草稿`, `导入草稿`, `首个未完成`, `待核`, `导出评阅表 CSV`, `否`). Add English template output to `scripts/offline_scoring.ts` and `scripts/offline_foundation_review.ts`, then update both English guides.
6. **Chinese Readability of Audit Ledger (`#/vault?tab=audit`):** The 238 `checksPerformed` arrays in `library/verification/verification_ledger.json` are currently English-only in Chinese mode (`2,538` CJK chars out of `68,318` rendered chars). Optionally add localized summaries for Chinese learners.
7. **Language Scope Note:** The online repository supports English (default) and Simplified Chinese only (no Spanish localization).

---

## 4. Governance & Build Hygiene Recommendations

1. **Refresh 4 Stale Evidence Version Pins (`Review pending: C12, C23, C33, C112`):**
   - Commit `bf9f36f` updated `C12`, `C23`, `C33`, and `C112` without regenerating `library/evidence/versions.json`, causing `npm run validate:library` to emit 4 warnings on every build. Re-review those 4 diffs and refresh their SHA-256 pins in `library/evidence/versions.json`.
2. **Legacy Guidance File/ID Year Suffixes (Cosmetic):**
   - `G21-fda-food-effect-2022.json` (`2026-05`), `G27-fda-antibacterial-pkpd-2022.json` (`2025-06`), and `G33-fda-be-rsabe-hvd-2022.json` (`2026-05`) have accurate 2025–2026 content while retaining `2022` in IDs/filenames for reference stability (document as intentional or alias cleanly if refactored).

---

## 5. Prioritized Execution Checklist (For Future Implementation PRs)

- [ ] **PR 1 (P0 · Core PK/PD & Campaign Science):** Fix MAJOR-1 (`C12` low-ER `fu` feedback), MAJOR-2 (`C37` FIH MABEL double-penalty + `V1` biologic loading), MAJOR-3 & MAJOR-4 (Campaign Stage 3 compartmental CL re-evaluation + separate weight vs renal `matchesCause`), and MAJOR-5 (`C13` active `cooperativityAlpha` + linear `α`). Update `PlotMath.tsx`, `CampaignMath.tsx`, `verify_math_models.py`, and Vitest suites.
- [ ] **PR 2 (P0/P1 · Clinical Pharmacology EN/ZH Terminology & Alignment):** Fix `C92` (`drug tolerance` in ZH+EN), all 11 `organ impairment`, all 8 `moderate inhibitor/inducer`, all 14 `poor/ultrarapid metabolizer`, 133 `waive/waiver` regulatory phrasing, calques (`closed-loop`, `make-up test-retest`), EN option length balance, and `C18`/`C20`/title parity. Refresh `library/evidence/versions.json` for `C12/C23/C33/C112`.
- [ ] **PR 3 (P2 · Numerical Edge Cases & Offline Instructor i18n):** Fix MINOR-1 through MINOR-6 (`ALPHA_RLT` GLP tox units, `QC-03`/`QC-04` expected NCA values, Stage 6 moderate-`fm` DDI branch, dynamic chart axes on C06/C15, C21 non-divisor trough capture, `. AtQ24H` spacing) and add English offline review HTML forms for `double-review.md` and `foundations-assessment.md`.
