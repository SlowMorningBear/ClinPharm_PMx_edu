# Foundations classroom exercises and question review

[简体中文](foundations-assessment.zh-CN.md) · [Documentation](../README.md)

## Practice explaining a decision

Use these two public, fictional scenarios in class. Allow one point each for locating source data, recalculating or justifying why an estimate is unavailable, explaining the evidence and stating the limits of the conclusion. Each scenario is worth four points.

1. Two analysts report identical pharmacokinetic parameters. One used scheduled sample times and the other used actual times that differed substantially. Which raw fields would you check? What could you recalculate? What cannot be inferred from the summaries?
2. A typical exposure ratio is 1.08 with a 90% interval of 1.02–1.14. No exposure–response data are available. Explain what the interval supports, what evidence is missing and where your conclusion applies.

## Arrange an independent review of the questions

The offline tool covers eight main decisions and 32 shorter decisions across C105–C112, with 128 options in total. To score learners’ written work, use [Offline distribution and double review](double-review.md).

From the repository root, install dependencies and generate a packet in a new directory under an existing parent. For classroom use, choose a separate seed for the batch and keep the files outside the repository in access-controlled storage. Shuffling cannot prevent prior exposure to public questions and answers.

```bash
npm ci
npx tsx scripts/foundation_review.ts --out ../pmx-review-demo --seed demo
```

The default is English (`--lang en`). Add `--lang zh` for Simplified Chinese. The language applies to the questions, options and form. Each language has its own packet ID, even with the same seed. The HTML form encodes choices automatically using the existing Chinese CSV headers and codes. The Python comparison report remains in Chinese.

Give each reviewer only their own folder, `reviewer-1` or `reviewer-2`, from a single packet. Both see the same shuffled questions and options with different reviewer numbers. Keep `owner/key.json` private and consult it only after archiving both independent returns.

### Reviewers

1. Open `review.html` locally and check the packet ID and reviewer number. If local HTML is blocked, follow the column instructions in `questions.md` and fill out `review.csv`.
2. Work independently without looking up the course. Select one option number or **Needs review** if context is missing, several answers fit or none fits. Give your reasoning and indicate prior exposure. Use **Additional notes (optional)** for alternative choices, ambiguities or suggested wording. Each text field allows 4,000 characters.
3. Use **First incomplete** to find the first unfinished item. There is no autosave. Before leaving, choose **Export draft** to save a JSON draft. Use **Import draft** to resume with the same packet and reviewer number.
4. After all 40 items, select **Export review CSV**. Check the codes and return only the downloaded CSV securely. If you must stop early, notify the organizer of missing responses instead of guessing.

### Organizer

Archive both returns, then place copies at `reviewer-1/review.csv` and `reviewer-2/review.csv`. Preserve UTF-8, headers and identifiers. For manual entry copy the codes for **Needs review** and prior exposure from the first page of `questions.md`. A blank choice counts as missing. Keep the booklets, HTML pages and key intact.

```bash
python3 scripts/compare_foundation_reviews.py ../pmx-review-demo
```

Keep `owner/comparison` private. Its `summary.md` lists missing responses, unresolved questions and prior exposure. Agreement uses only questions where both reviewers chose a number. They may agree with each other and still differ from the key. Check the subset where both gave reasons and explicitly reported no prior exposure. `0/0` means there are no comparable records.

The `differences.csv` file contains all 40 questions. Consult the archived returns and enter the evidence location, conclusion, rationale and question version in the last four columns of a complete copy. For retained questions record why and give the current version. Keep unresolved items separate from errors and preserve the independent decisions.

```bash
cp -n ../pmx-review-demo/owner/comparison/differences.csv ../pmx-review-demo/owner/follow-up.csv
# Run after filling in follow-up.csv
python3 scripts/compare_foundation_reviews.py ../pmx-review-demo --follow-up ../pmx-review-demo/owner/follow-up.csv --out ../pmx-review-demo/owner/checked-01
```

Keep working in the same complete copy and select a fresh output directory each time. If a return is corrected, regenerate the template and reconcile previous entries. File checks can detect mismatches but cannot establish reviewer identity or independence.
