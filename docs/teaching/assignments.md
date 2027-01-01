# Independent assignments and scoring examples

[简体中文](assignments.zh-CN.md) · [Documentation](../README.md)

Expand **Assignments** on the home page or use a case link below to open step 5. Each track pairs a main assignment with a transfer task that asks you to apply the same skill to new data and questions. For a delayed assessment, wait until the agreed date to open the transfer task.

## Complete and submit your work

1. Choose **Main assignment** or **Transfer task**. Read the table or select **Download data (CSV)**. The data are fictional. `NA` means missing.
2. Answer all four prompts. Show intermediate calculations, evidence and limits. Select your confidence from 1 (lowest) to 5 (highest). Omit personal information.
3. To pause, expand **Save or restore a draft** and select **Download draft**. Switching tasks keeps both sets of answers in memory. Download each separately before leaving or refreshing. To resume, select **Choose draft** on the matching task, open your `.draft.json` and select **Restore draft**. This replaces your answers and confidence. Drafts must match the case, task, version and worksheet and be at most 2 MB.
4. Select **Submit and lock**, then **Download work (JSON)**. Send the final JSON through the secure channel specified by your instructor. Drafts cannot be submitted. The site neither uploads your answers nor adds them to your progress record.
5. After downloading, select **Show answer key and self-assessment**. Both JSON files exclude the key and self-ratings. Confirming **Start over** clears this task’s answers and ratings.

## Choose a track

| Track | Step 5 | Main assignment | Mistake to watch for in the transfer task |
|---|---|---|---|
| 0 | [C105](https://slowmorningbear.github.io/ClinPharm_PMx_edu/#/case/C105/act5) | AUC calculation log comparing two interpolation methods | Treating a missing endpoint as zero |
| 1 | [C70](https://slowmorningbear.github.io/ClinPharm_PMx_edu/#/case/C70/act5) | Assumptions review using consistent clearance units | Calculating total clearance without body weight |
| 2 | [C01](https://slowmorningbear.github.io/ClinPharm_PMx_edu/#/case/C01/act5) | Source checklist separating fictional dialogue from citations | Counting a forwarded citation twice |
| 3 | [C90](https://slowmorningbear.github.io/ClinPharm_PMx_edu/#/case/C90/act5) | Model comparison of finite values and a long-run limit | Reusing a retention fraction after assumptions change |
| 4 | [C104](https://slowmorningbear.github.io/ClinPharm_PMx_edu/#/case/C104/act5) | Method applicability statement identifying the denominator | Inferring local exposure from plasma values |
| 5 | [C02](https://slowmorningbear.github.io/ClinPharm_PMx_edu/#/case/C02/act5) | Briefing on benefits and adverse events separately | Ranking by evaluable cases alone |
| 6 | [C113](https://slowmorningbear.github.io/ClinPharm_PMx_edu/#/case/C113/act5) | Decision memo checking raw ratios and direction | Rounding before applying a cutoff |
| 7 | [C06](https://slowmorningbear.github.io/ClinPharm_PMx_edu/#/case/C06/act5) | Statistical review of an upper bound | Confusing SD with SE or accepting equality at a strict cutoff |
| 8 | [C38](https://slowmorningbear.github.io/ClinPharm_PMx_edu/#/case/C38/act5) | Source correction sheet checking identifiers and dates | Treating commentary as an independent source |
| 9 | [C117](https://slowmorningbear.github.io/ClinPharm_PMx_edu/#/case/C117/act5) | Sensitivity analysis of device records and dosing | Counting multiple device events as multiple doses |
| 10 | [C47](https://slowmorningbear.github.io/ClinPharm_PMx_edu/#/case/C47/act5) | Risk communication brief checking duplicate reports | Comparing counts without person-time |
| 11 | [C52](https://slowmorningbear.github.io/ClinPharm_PMx_edu/#/case/C52/act5) | Model validation review checking participant overlap | Treating row and participant weighting as equivalent |
| 12 | [C61](https://slowmorningbear.github.io/ClinPharm_PMx_edu/#/case/C61/act5) | Troubleshooting checklist linking QC-03, C49 and C61 | Comparing models on different subsets |

## Score the work

Check the case, task, version and table in the submitted JSON. It includes four responses, confidence and the local submission timestamp. Score each response independently. Give **0** for missing or incorrect reasoning, **1** for a sound approach with incomplete support and **2** for verifiable evidence with explicit limits. Confidence contributes no points. Flag a conclusion in the wrong direction separately, regardless of the total out of 8.

| Dimension | Full credit on C105 | Full credit on C113 |
|---|---|---|
| Data interpretation | The window is 0–3. The first interval includes zero and only one reading follows the peak. | Divide scenario exposure by reference exposure. Include both endpoints of [0.70, 1.80]. |
| Quantitative reasoning | Linear areas of 2 and 6 total 8. Log interpolation on the decline gives a total of 2 + 4 / ln(2) ≈ 7.771. | 1.00 and 0.72 fall inside. The signed difference for 0.48 is 0.48 − 0.70 = −0.22. |
| Use of evidence | Both observed areas can be reproduced. One post-peak point cannot establish the terminal slope. In the transfer task, substituting zero adds 8 mg·h/L. | The high-fat row refutes both summaries. In the transfer task, 1.80 and 1.81 both display as 1.8 but fall on opposite sides of the decision rule. |
| Decision communication | Report the window and interpolation method. Explain why extrapolation needs more late samples. | Point estimates alone cannot establish equivalence. Request the design, sample size and variability. |

In **C61**, exclude the event row from the observation count. One of three scheduled observations falls below the quantification limit. Residuals of +1 and −1 cancel, but their mean absolute value is 1. In the transfer task, rows p and r give mean absolute residuals of 1 for A and 1.5 for B. Report the missing prediction separately from the comparison.

## Classroom use

The [English](../../library/assignments/english.ts) and [Chinese](../../library/assignments/tasks.ts) questions are public. Answer keys load with the page. Locking an answer cannot establish independent work or prior exposure. For private, staged handouts or two independent reviewers, see [Offline distribution and double review](double-review.md).
