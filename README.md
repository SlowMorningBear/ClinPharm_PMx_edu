# PMx_edu

**Can you trust a half-life estimate based on just 48 hours of sampling?** In the first case, a draft report gives a half-life of 19.2 hours. Decide what the data support, recalculate exposure and recommend the next sampling schedule.

[Start the first case · 25 min](https://slowmorningbear.github.io/PMx_edu/#/case/C105/act1) · [Open the course](https://slowmorningbear.github.io/PMx_edu/) · [About](ABOUT.md) · [中文版](README.zh-CN.md)

PMx_edu is a free, browser-based course in **clinical pharmacology and pharmacometrics**. Its 13 learning tracks cover 118 cases, 40 interactive simulators and 236 guided exercises. No sign-up is required.

[![Course home with the first lesson, a concentration–time sketch and learning tracks](docs/engineering/visual/homepage.png)](https://slowmorningbear.github.io/PMx_edu/)

The course opens in English. Select **中文** in the header on any page to read it in Chinese, or **English** to switch back. You keep your place, answers, simulator settings and draft in the current session. Both languages use the same progress record.

## Try one case

| Step | What you do in [C105](https://slowmorningbear.github.io/PMx_edu/#/case/C105/act1) |
| --- | --- |
| [1 · Read](https://slowmorningbear.github.io/PMx_edu/#/case/C105/act1) | Identify the last sampling time and how much AUC the report extrapolates. |
| [2 · Decide](https://slowmorningbear.github.io/PMx_edu/#/case/C105/act2) | Choose a response before reading the scientific and regulatory critique. |
| [3 · Model](https://slowmorningbear.github.io/PMx_edu/#/case/C105/act3) | Change the elimination half-life and explore accumulation. Check your numeric answers and assumptions separately. |
| [4 · Review](https://slowmorningbear.github.io/PMx_edu/#/case/C105/act4) | Compare the sponsor’s position with a simulated review and check what each reference supports. |
| [5 · Submit](https://slowmorningbear.github.io/PMx_edu/#/case/C105/act5) | Download a three-point dataset. Compare linear and linear-up/log-down trapezoids and explain what you still need to estimate a terminal slope. |

**Save your work before leaving.** The browser saves your learning record locally and remembers your language separately. The current tab remembers your lesson position. Switching language preserves unsaved inputs in place. Reloading or navigating away can discard simulator settings and drafts. Download drafts and completed assignments separately. Use **My progress** on the home page to export or import a record, preview changes or restore the last import backup. There is no automatic sync between devices.

## Choose a starting point

- [Browse cases](https://slowmorningbear.github.io/PMx_edu/#/catalog) by track, development stage, modality or therapeutic area. Search in either language. Each case has two guided exercises, with 810 numeric checks across the course.
- [Explore the lab](https://slowmorningbear.github.io/PMx_edu/#/sandbox) or try [12 troubleshooting exercises](https://slowmorningbear.github.io/PMx_edu/#/sandbox/pmx_clinic) on NM-TRAN data and NONMEM logs.
- [Run an eight-stage development campaign](https://slowmorningbear.github.io/PMx_edu/#/campaign?archetype=CD3_TCE&seed=202604). This link fixes the starting archetype and seed. Your decisions determine the outcome.
- [Look up evidence](https://slowmorningbear.github.io/PMx_edu/#/vault?tab=audit) by PMID or identifier. The library includes 56 FDA, ICH and EMA guidance documents, 58 regulatory and historical cases, 250 review ledger entries and 577 citation records. A source can occur in multiple records.

## Scope and translation

The projects are fictional or composite teaching scenarios. Simulated exchanges do not represent agency statements. Use the cited publications and dated guidance to check claims. Simplified models and example data are for education only. Do not use them for patient care, trial decisions or regulatory submissions. Never enter identifiable patient information or confidential project data.

The English edition uses the public Chinese course as its source. Google Translate assisted with draft passages. Subsequent editing and automated consistency checks do not constitute independent clinical or regulatory review of every sentence. Translations are bundled with the site. The course does not send learner text to a translation service. Original quotations, executable code, learner work and some historical records retain their original language. Most historical technical reports in [the documentation index](docs/README.md) are in Chinese.

## Run locally

Use Node.js 24. Vite normally serves the app at [localhost:5173](http://localhost:5173/).

```bash
git clone https://github.com/SlowMorningBear/PMx_edu.git
cd PMx_edu
npm ci
npm run dev
```

For verification, use Python 3.12 in a virtual environment and a local installation of Chrome or Chromium. Set `CHROME_PATH` if necessary.

```bash
python3 -m pip install --only-binary=:all: -r scripts/requirements-c52.txt playwright==1.62.0
npm run verify:all
npm run test:e2e
python3 scripts/check_languages.py dist
python3 scripts/check_visual.py dist --language en
python3 scripts/check_visual.py dist --language zh
```

`verify:all` validates the library and English text, runs 93 numerical comparisons between TypeScript and Python, checks open-source reproductions of the NONMEM examples, runs the unit tests, checks types and builds the site. The [clinical terminology review](docs/engineering/english-review.md) covers drug names, study assumptions and corrections shared by both languages. [Maintaining the English edition](docs/engineering/localization.md) explains coverage, source changes and language-switch tests.

<details>
<summary>Model checks, course code and evidence boundaries</summary>

- All 21 NONMEM teaching examples include synthetic CSVs. Twenty illustrate initial-value checks. [C58](https://slowmorningbear.github.io/PMx_edu/#/case/C58/act3) also covers population estimation. `npm run verify:nonmem` checks the equations and C58 parameters with open-source tools. The project has not compiled or fitted these examples in NONMEM.
- `npm run verify:population` checks [C58 interval coverage](docs/reviews/a4a058e/c58.md) and refits the [C109 model](docs/reviews/a4a058e/c109.md) with four random effects and nine fixed parameters in 300 synthetic subjects. The [C109 review](docs/reviews/4204924/README.md) compares FOCEI, SAEM and marginal likelihood estimates. With the [R dependencies](.github/workflows/verify-r.yml) installed, run `npm run verify:r` for R and mrgsolve.
- See the [case and simulator audit](docs/reviews/a4489df/README.md), [claim and source index](docs/reviews/193e243/README.md), [C58 fitting notes](docs/reviews/2db1de5/README.md), [teaching scripts](docs/teaching/course-artifacts.md), [question revisions](docs/reviews/6ded3f9/README.md) and [visual checks](docs/engineering/visual-review.md).

</details>

[PR checks](https://github.com/SlowMorningBear/PMx_edu/actions/workflows/verify-pr.yml) · [Browser Python](.github/workflows/verify-python.yml) · [Pages deployment](https://github.com/SlowMorningBear/PMx_edu/actions/workflows/deploy.yml) · [MIT license](LICENSE)
