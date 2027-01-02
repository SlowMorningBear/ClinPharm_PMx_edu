# ClinPharm_PMx_edu

**Is 48 hours of sampling enough to estimate the terminal half-life?** In the first case, a draft report puts it at 19.2 hours. Decide what the data support, recalculate exposure and recommend the next sampling schedule.

[Start the first case · 25 min](https://slowmorningbear.github.io/ClinPharm_PMx_edu/#/case/C105/act1) · [Open the course](https://slowmorningbear.github.io/ClinPharm_PMx_edu/) · [Course guides](docs/README.md) · [About](ABOUT.md) · [中文版](README.zh-CN.md)

ClinPharm_PMx_edu is a free, browser-based course in **clinical pharmacology and pharmacometrics**. Its 13 learning tracks cover 118 cases, 40 interactive simulators and 236 guided exercises. No sign-up is required.

[![Course home with the first lesson, a concentration–time sketch and learning tracks](docs/images/homepage.png)](https://slowmorningbear.github.io/ClinPharm_PMx_edu/)

The course opens in English. Select **中文** in the header on any page to read it in Chinese, or **English** to switch back. You keep your place, answers, simulator settings and draft in the current session. Both languages use the same progress record.

## Try one case

| Step | What you do in [C105](https://slowmorningbear.github.io/ClinPharm_PMx_edu/#/case/C105/act1) |
| --- | --- |
| [1 · Read](https://slowmorningbear.github.io/ClinPharm_PMx_edu/#/case/C105/act1) | Find the last sampling time, the reported half-life and the percentage of the total area under the curve (AUC) attributed to extrapolation. |
| [2 · Decide](https://slowmorningbear.github.io/ClinPharm_PMx_edu/#/case/C105/act2) | Choose a response before reading the scientific and regulatory critique. |
| [3 · Model](https://slowmorningbear.github.io/ClinPharm_PMx_edu/#/case/C105/act3) | Change the assumed elimination half-life and observe how accumulation changes. Check your calculations and assumptions separately. |
| [4 · Review](https://slowmorningbear.github.io/ClinPharm_PMx_edu/#/case/C105/act4) | Compare the sponsor’s position with a simulated review and check what each reference supports. |
| [5 · Submit](https://slowmorningbear.github.io/ClinPharm_PMx_edu/#/case/C105/act5) | Download a three-point dataset. Compare the linear and linear-up/log-down trapezoidal methods. Explain what additional observations you need to estimate the terminal slope. |

**Save your work before leaving.** The current tab remembers your place. Switching languages preserves your inputs, but reloading or leaving the page can discard simulator settings and drafts.

- **Assignments.** Use **Save or restore a draft** to continue later. **Submit and lock** finalizes your answers on this device. Select **Download work (JSON)** to keep the completed file. The course does not send it to an instructor.
- **Learning record.** The browser stores your record and language preference separately. Open **My progress** on the home page to export or import a record, preview changes or restore the last backup. You can download a damaged record before recovery. Records from newer versions open in read-only mode. Records do not sync automatically across devices. Campaign statistics cover the last 30 runs.

## Choose a starting point

- [Browse cases](https://slowmorningbear.github.io/ClinPharm_PMx_edu/#/catalog) by track, development stage or modality. Group cases by therapeutic area or search in either language. Each case has two guided exercises, with 810 numeric checks across the course.
- [Explore the lab](https://slowmorningbear.github.io/ClinPharm_PMx_edu/#/sandbox). Change a parameter and open **Formulas and assumptions** beside the chart to see the current example, units and limits. Try [12 troubleshooting exercises](https://slowmorningbear.github.io/ClinPharm_PMx_edu/#/sandbox/pmx_clinic) on NM-TRAN data and NONMEM logs.
- [Run an eight-stage development campaign](https://slowmorningbear.github.io/ClinPharm_PMx_edu/#/campaign?archetype=CD3_TCE&seed=202604). Open the **Decision guide** to compare one change at a time or try a calculation. At the end, replay a choice with the other decisions held fixed. You can also import a V5 run to explore alternatives without changing your score.
- [Look up evidence](https://slowmorningbear.github.io/ClinPharm_PMx_edu/#/vault?tab=audit) by PMID or identifier. The library includes 56 entries on FDA, ICH and EMA guidance and programs, 58 regulatory and historical cases, 238 review ledger entries and 577 citation records. A source can occur in multiple records.

## How to interpret the material

The projects are fictional or composite teaching scenarios. Simulated exchanges do not represent agency statements. Use the cited publications and dated guidance to check claims. Simplified models and example data are for education only. Do not use them for patient care, trial decisions or regulatory submissions. Never enter identifiable patient information or confidential project data.

Both languages use the same calculations, questions and scoring rules. Translations are included with the course. Quoted text, code and your own work stay in their original language. Check the [source guide](docs/teaching/source-review.md) for examples of what the evidence supports.

## Run locally

Use Node.js 24. The local server normally opens at [localhost:5173](http://localhost:5173/).

```bash
git clone https://github.com/SlowMorningBear/ClinPharm_PMx_edu.git
cd ClinPharm_PMx_edu
npm ci
npm run dev
```

For a local build with the course checks, use Python 3.12 in a virtual environment. The checks include 98 numerical comparisons between Python and TypeScript.

```bash
python3 -m pip install --only-binary=:all: -r scripts/requirements-c52.txt
npm run verify:all
```

See [Running the code examples](docs/teaching/course-artifacts.md) for Python, R, mrgsolve and NONMEM. The open-source examples use synthetic data. The control streams have not been compiled or fitted in NONMEM.

[Simulator guide](docs/models/README.md) · [Assignments](docs/teaching/assignments.md) · [MIT license](LICENSE)
