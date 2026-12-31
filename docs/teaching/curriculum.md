# Learning tracks and case index

[中文版](curriculum.zh-CN.md) · [Course guides](../README.md) · [All cases](https://slowmorningbear.github.io/PMx_edu/#/catalog)

New to pharmacometrics? Start with [C105 on noncompartmental analysis](https://slowmorningbear.github.io/PMx_edu/#/case/C105/act1) and work through C112. If you have a question in mind, open a track below or search the case library by ID, drug class or keyword in either language.

| Track | Cases | Case IDs | Question to explore |
| --- | ---: | --- | --- |
| [0 · Foundations](https://slowmorningbear.github.io/PMx_edu/#/catalog?track=TRACK_FOUNDATIONS) | 8 | C105–C112 | Can you trust a half-life estimate? Use noncompartmental analysis, accumulation ratios and dose proportionality to judge the evidence. |
| [1 · Small molecules & DMPK](https://slowmorningbear.github.io/PMx_edu/#/catalog?track=TRACK_FIH_SM_DMPK) | 13 | C13, C69–C80 | How well do animal data predict human exposure? Compare clearance estimates, allometric scaling and safety margins. |
| [2 · Oncology dose escalation](https://slowmorningbear.github.io/PMx_edu/#/catalog?track=TRACK_FIH_ONC) | 10 | C01, C14, C26, C28, C81–C86 | How would you choose a starting dose and escalation strategy for an antibody–drug conjugate or a bispecific antibody? |
| [3 · Biologics & specialty drugs](https://slowmorningbear.github.io/PMx_edu/#/catalog?track=TRACK_FIH_BIOLOGICS) | 13 | C46, C87–C98 | How do target binding, brain distribution and a long half-life affect observation periods in first-in-human studies? |
| [4 · Advanced therapies](https://slowmorningbear.github.io/PMx_edu/#/catalog?track=TRACK_FIH_NEXTGEN) | 9 | C09, C42, C44, C99–C104 | What measure of local exposure would you use for an RNA, cell or gene therapy? |
| [5 · Oncology dose optimization](https://slowmorningbear.github.io/PMx_edu/#/catalog?track=TRACK_ONC_OPT) | 7 | C02, C16, C25, C27, C29, C30, C118 | Does a higher dose add benefit? Weigh exposure and efficacy against adverse events. |
| [6 · Formulation & bridging](https://slowmorningbear.github.io/PMx_edu/#/catalog?track=TRACK_BIOPHARM) | 9 | C15, C17, C24, C34–C36, C48, C68, C113 | What exposure data would support a change in formulation, meal conditions or route of administration? |
| [7 · Interactions & safety](https://slowmorningbear.github.io/PMx_edu/#/catalog?track=TRACK_DDI_SAFETY) | 9 | C03, C04, C06, C12, C20, C31–C33, C114 | Can you separate a drug interaction from organ impairment or measurement bias? Examine exposure ratios and QTc limits. |
| [8 · Biologics & rare diseases](https://slowmorningbear.github.io/PMx_edu/#/catalog?track=TRACK_IMMUNO_RARE) | 7 | C05, C11, C37–C41 | Do the exposure and immunogenicity data support a longer dosing interval or a biosimilarity assessment? |
| [9 · Infection & special populations](https://slowmorningbear.github.io/PMx_edu/#/catalog?track=TRACK_INFECTIOUS_SP) | 8 | C10, C19, C21–C23, C66, C67, C117 | How do age, critical illness or missed doses affect target attainment and the exposure remaining after treatment stops? |
| [10 · CNS, RNA therapies & REMS](https://slowmorningbear.github.io/PMx_edu/#/catalog?track=TRACK_CNS_NEXTGEN) | 5 | C07, C08, C43, C45, C47 | Why might the response lag behind the plasma concentration? Explain the timing and how to manage risks after approval. |
| [11 · Global strategy & oversight](https://slowmorningbear.github.io/PMx_edu/#/catalog?track=TRACK_PMX_GOV) | 8 | C18, C49–C54, C115 | What could undermine a model or its evidence base? Investigate quantification limits, external controls and validation methods. |
| [12 · Advanced modeling](https://slowmorningbear.github.io/PMx_edu/#/catalog?track=TRACK_PMX_MASTERY) | 12 | C55–C65, C116 | Which decision can the model inform? Try dose finding, optimal sampling, population modeling and model diagnostics. |

Each of the 118 cases belongs to one track. A case may span several stages of development. DMPK stands for drug metabolism and pharmacokinetics. FIH stands for first in human.

## Three ways to start

- **Interpret a measurement.** In [the C105 simulator](https://slowmorningbear.github.io/PMx_edu/#/case/C105/act3), separate observations from assumptions. Use the [assignment](https://slowmorningbear.github.io/PMx_edu/#/case/C105/act5) to calculate the area under the curve and explore the effect of a missing final sample.
- **Troubleshoot a model.** Distinguish dosing events from observations in the [diagnostic workshop](https://slowmorningbear.github.io/PMx_edu/#/sandbox/pmx_clinic). It has six NM-TRAN data exercises and six NONMEM log exercises. Read [C49 on observations below the quantification limit](https://slowmorningbear.github.io/PMx_edu/#/case/C49/act1) before tackling the [C61 assignment](https://slowmorningbear.github.io/PMx_edu/#/case/C61/act5).
- **Trace a claim to its source.** Read the [simulated exchange in C38](https://slowmorningbear.github.io/PMx_edu/#/case/C38/act4). Look up G37 in the [reference library](https://slowmorningbear.github.io/PMx_edu/#/vault?tab=audit). Use the [source worksheet](https://slowmorningbear.github.io/PMx_edu/#/case/C38/act5) to distinguish documented guidance from classroom assumptions.

Each case has one main decision and four follow-up decisions, for 590 in total. Step 3 includes two guided exercises. In step 5, one case per track offers a [main assignment and a transfer task](assignments.md).

## Follow a project through development

The [campaign](https://slowmorningbear.github.io/PMx_edu/#/campaign) offers nine project types. To compare two strategies, start both runs with the [same project and random seed](https://slowmorningbear.github.io/PMx_edu/#/campaign?archetype=CD3_TCE&seed=202604). Change one decision at a time and record the consequences.

| Stages | What to compare |
| --- | --- |
| 1–2 | Compare starting doses and exposure ranges during single and multiple ascending dose studies. |
| 3 | Examine how many samples fall below the quantification limit. Interpret the population PK diagnostics. The campaign illustrates M1 and M3 with simplified rules. |
| 4 | Examine how manufacturing changes, sampling bias and competing demands on resources affect the evidence. |
| 5–6 | Compare conditional power with the probability of success under uncertainty. Revisit assumptions about special populations and drug interactions. |
| 7–8 | Revise the draft label in light of the simulated regulatory review, then revisit your decisions. |

[Course home](https://slowmorningbear.github.io/PMx_edu/) · [Running the code examples](course-artifacts.md) · [Course guides](../README.md)
