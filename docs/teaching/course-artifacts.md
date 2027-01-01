# Running the code examples

[中文版](course-artifacts.zh-CN.md) · [Course guides](../README.md) · [Simulator guide](../models/README.md)

Open step 3 of a case and expand the code section. Check the required software, inputs, units and expected output before running the example. The script and the interactive simulator may illustrate different questions. Compare values only when the datasets, parameter values, time grids and units match.

| Format | Cases | How to run it |
| --- | ---: | --- |
| Python | 25 | Select **Run in browser (WASM)** or download the `.py` file. |
| R | 51 | Download the `.R` file and run it locally with the listed packages. |
| mrgsolve with an R script | 7 | Run the `.R` file with mrgsolve and a working C++ toolchain. |
| mrgsolve model | 14 | Download the `.cpp` model or select **Download R example** for a complete unit-pulse example. |
| NONMEM | 21 | Download the `.ctl` file and its synthetic CSV together. See the instructions below. |

## Python in the browser

Try [C52](https://slowmorningbear.github.io/ClinPharm_PMx_edu/#/case/C52/act3). The first run fetches Pyodide 0.26.4 and dependencies on demand. Each run starts a fresh worker. The 90-second limit includes downloads. If the network blocks the runtime or the job times out, download the script and run it locally. Only run files you trust.

**Check for participant overlap.** C52 generates two rows per participant for 150 fictional people. Five-fold cross-validation groups the first 100 by participant. The remaining 50 form a separate study. Predictions are averaged per participant before scoring. Splitting at the row level could put the same person in both training and validation sets. The synthetic outcome cannot establish performance in patients.

## R and mrgsolve

Start in a clean R session. Match package versions when comparing numerical results. The R lessons have been run with R 4.5.0. Some cards suggest R 4.4. See the [package list](../../.github/workflows/verify-r.yml) if you need a local setup.

- In [C06](https://slowmorningbear.github.io/ClinPharm_PMx_edu/#/case/C06/act3), use the full covariance matrix to calculate the two-sided 90% Wald interval for the contrast with placebo.
- In [C27](https://slowmorningbear.github.io/ClinPharm_PMx_edu/#/case/C27/act3), the likelihood ratio test adds a second exposure term and an interaction together. A significant two-degree-of-freedom test alone cannot establish synergy.
- In [C75](https://slowmorningbear.github.io/ClinPharm_PMx_edu/#/case/C75/act3), the script prints diagnostic values. Calling the fitting function separately requires additional data.
- In [C01](https://slowmorningbear.github.io/ClinPharm_PMx_edu/#/case/C01/act3), the R example supplies a synthetic unit pulse to the first compartment. Use it to inspect the model response. It does not define a clinical regimen.

## NONMEM controls and synthetic data

Use **Download synthetic CSV** and keep the original filename in the same directory as the control stream. Compare the column order with `$INPUT` and the filename with `$DATA`. **Field definitions and blank header** provides a header template without observations. Never substitute patient data.

Twenty examples use `MAXEVAL=0` to illustrate initial predictions or likelihood contributions. They do not estimate population parameters. The [C58 example](../models/c58.md) uses 450 synthetic participants to study disease progression. The [full C109 fit](../models/c109.md) uses a separate cohort of 300 people. The short C109 download remains an initial-value exercise.

The browser displays the control streams. The open-source calculations check selected equations and estimation methods. These files have not been compiled or fitted in NONMEM.

## Reproduce the numerical examples locally

From the repository root, use Node.js 24 and a Python 3.12 virtual environment. The export command writes controls and data to a temporary directory.

```bash
npm ci
python3 -m pip install --only-binary=:all: -r scripts/requirements-c52.txt
out=$(mktemp -d)
python3 -B scripts/check_course_nonmem.py --export "$out"
```

Open `summary.tsv` and `comparisons.csv` in that directory. Run `npm run verify:population` to explore the C58 and C109 comparisons. With R and the required packages installed, `npm run verify:r` also runs the R and mrgsolve examples.
