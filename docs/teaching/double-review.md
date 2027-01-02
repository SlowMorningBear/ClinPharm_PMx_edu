# Offline distribution and double review

[简体中文](double-review.zh-CN.md) · [Documentation](../README.md)

Use this optional workflow for two independent ratings of the same written work. It accepts final JSON exports from [public assignments](assignments.md) in either language or from private worksheets you supply. For a review of the questions themselves, use [Foundations question review](foundations-assessment.md).

The commands below generate English forms by default. Use `--lang en` or `--lang zh` on each `npx tsx` command to choose English or Simplified Chinese. Public prompts and scoring guides follow this setting. Your private questions and learners’ answers stay in their original language. The HTML forms encode choices automatically using the existing Chinese CSV headers and codes. The Python reports remain in Chinese.

The tools process files locally. They cannot verify identity, consent, independent work or prior exposure. Keep submissions, private questions, batch files and results in access-controlled storage outside the repository. Store contact details separately. Never post these files in public issues or commits.

## Try a fictional batch

Use Node.js 24 and Python 3.12. Run `npm ci` at the repository root, then run the commands below from there. Each output directory must be new. These examples write next to the repository.

```bash
npx tsx scripts/prepare_assignment_review.ts --demo C105 --out ../demo-input
npx tsx scripts/prepare_assignment_review.ts --input ../demo-input/batch.json --out ../demo-packet
python3 scripts/report_assignment_review.py ../demo-packet --out ../demo-first
```

The example has two learners, two main submissions and one day-14 transfer submission. The second transfer task is missing. With blank score sheets you should see three submissions awaiting review, no comparable ratings and no eligible pairs. A fraction of `0/0` means there were no comparable records. Two explicit zero scores would count as ratings.

## Distribute private worksheets in two stages

Public assignments include accessible answer keys. For a separate assessment, keep your own `bank.json` outside the repository. Use keys such as `F01` (F plus two or three digits). Each entry needs nonempty `title`, `format` and `goal` strings, a positive integer `version`, and `main` and `transfer` objects. Follow the [task examples](../../library/assignments/tasks.ts) for each stage.

- Supply a `brief` and a rectangular `table` with at least two columns and one data row. Use unique text headers, label units and mark missing values explicitly.
- Provide four distinct `prompts` and four distinct `reference` entries in the same order as the rubric in [Assignments](assignments.md).
- Change the data, questions and answers for the transfer task. Replacing numbers with identical text does not count. Check content and difficulty yourself.

```bash
npx tsx scripts/export_worksheets.ts --bank ../bank.json --out ../handouts
```

Give each learner only the assigned HTML file from `main/` initially. Send the corresponding `transfer/` file on day 14. Neither file contains the key or the other task. The organizer controls release dates. Archive the exact bank used. Both forms carry an identifier covering both stages and the rubric. If either stage or the rubric changes, increase the version and regenerate both forms.

Learners open the file in a browser that allows local HTML. The form works offline with no autosave. Answer all four prompts, choose a confidence rating and click **Lock and download JSON**. Downloading again preserves the submission time. Return only the JSON by the agreed secure channel.

To rehearse with this bank, replace `--demo C105` with `--demo F01` using an actual bank ID. Add `--bank ../bank.json` to both preparation commands.

## Collect a batch

Explain the purpose, withdrawal process, retention and deletion arrangements before obtaining consent. Start a separate directory for each real batch. Use the generated `batch.json` as a template. Keep both stages together for one cohort, case and version.

| Field | What to record |
|---|---|
| `cohort` | Choose `demo`, `pilot` or `rollout` and report each separately. |
| `caseId`, `version` | Match the distributed material. Public cases use C identifiers and private cases use F identifiers. |
| `declined`, `withdrawn` | Counts only. Omit individual rows and submissions for these people. |
| `people` | One row per current participant, with `consent` set to `true` and a unique random `code` such as `P001` (P plus 3–8 digits). At least one row is required. |
| `main`, `transfer` | For each submission record `file`, `seen` and `hinted`. Include the actual elapsed days as `day` for transfer. Put files beside the manifest. Give each a unique name using letters, digits, underscores or hyphens plus `.json`. |
| `seen`, `hinted` | Prior exposure and use of hints respectively. Use `true`, `false` or `null` for unknown. |
| Missing stage | Replace the entire stage with an object containing only `missing`. Use `pending`, `absent`, `technical` or `other`. |

Run the `--input` command above with the actual manifest and a fresh output path. Include `--bank ../bank.json` for private forms. Preparation checks the worksheet, version, answers and export fields. Identical stage, timestamp, confidence and answers trigger a duplicate check even if filenames differ. Check originals if preparation stops. Device clocks are unverified.

Check free text for identifying information before distribution. Small groups can still be recognizable. On withdrawal, remove the records under the consent agreement, rebuild the batch and apply the same retention rules to earlier packets and reports.

## Score independently

1. Send each reviewer only their own folder, `reviewer-1` or `reviewer-2`. The packet shuffles work within each stage and omits pairings, original filenames, timestamps and confidence. Keep `owner/roster.json` and `owner/checksums.json` private.
2. Open `scores.html` and check the batch and reviewer number. Score each dimension 0, 1 or 2. Select **Yes** or **No** to indicate whether the conclusion contains a major directional error. Explain the rating. Leave all rating fields blank for unreviewed work. Enter zero explicitly. A partial rating blocks export.
3. There is no autosave. Use **Export draft** to save a JSON draft and **Import draft** to resume your own work. **First incomplete** finds the first unfinished item. Select **Export scores CSV** and return only the downloaded `scores.csv`.
4. If HTML is blocked, follow the column instructions and copy the Yes or No codes from `works.txt` into the supplied CSV. Preserve UTF-8, headers, identifiers and all rows. When no submissions were returned, the tool omits the HTML and the organizer can report missing work using the blank sheets.

## Resolve disagreements

Archive both original ratings. Replace only `scores.csv` in each corresponding reviewer directory with a copy of the return. Keep the other files intact for verification. If the pairing or exposure information needs correction, rebuild from the corrected manifest and reconcile the ratings.

For the demo, give one transfer submission scores of 2, 0, 1, 1 and 0, 2, 1, 1 respectively. Both reviewers select **No** and give reasons. Agree on all other work. The equal totals still leave one disagreement.

```bash
python3 scripts/report_assignment_review.py ../demo-packet --out ../demo-scored
cp -n ../demo-scored/decisions.csv ../demo-decisions.csv
```

Check `pending.csv` for missing ratings. The `decisions.csv` template contains submissions where both reviewers scored the work but differed on any dimension or major error flag. In the complete copy enter the four adjudicated scores in F–I, the major error flag in J, rationale in K, adjudicator code in L and whether the rubric needs revision in M. For J and M copy the Yes or No codes from `works.txt`. Keep original ratings, checksums and all unresolved rows. Continue in the same copy. If an original rating or reason changes, regenerate the template and reconcile previous decisions.

```bash
python3 scripts/report_assignment_review.py ../demo-packet --out ../demo-after --decisions ../demo-decisions.csv
```

## Interpret the report

Read `summary.md` for counts of participants, withdrawals, returns, outstanding reviews and final ratings. Agreement uses only work rated by both reviewers. Final scores require full agreement or a completed adjudication. Keep reports from successive runs separate to avoid counting the same people twice.

The day-14 table counts each current participant once, using the first applicable exclusion. Pairs require two final scores exactly 14 days apart and explicit confirmation of no prior exposure and no hints at either stage. Other intervals and unknown exposure remain in the overall report. The paired difference is the transfer total minus the main total. Check individual dimensions and new major errors even when totals match. These differences cannot establish equal task difficulty, causality or learning gains.
