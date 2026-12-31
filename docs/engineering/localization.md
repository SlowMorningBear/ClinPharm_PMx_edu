# Maintaining the English and Chinese editions

[Course](https://slowmorningbear.github.io/PMx_edu/) · [English overview](../../README.md) · [中文说明](../../README.zh-CN.md)

## What the language control changes

A new visitor sees English, even in a Chinese browser. The header offers the other language on every route, including error pages. The browser stores only `en` or `zh` under `pmx_edu_language_v1`. The preference is independent of the learning profile, backup, theme and lesson position. If local storage is unavailable, the switch still works until the page reloads. A shared link identifies the lesson, question, reference tab or campaign configuration. It respects the recipient’s language preference.

React keeps the current page mounted. The selected and submitted choices, simulator parameters, worksheet input, filters and campaign actions stay in memory. Content is selected by stable IDs. A language switch does not submit work or export any data. Changing routes or refreshing is different. Download unfinished work before leaving. Older V4 campaign reports lack ordered actions, so their original narrative is available in its saved language. User-entered text, quotations and executable examples retain their original wording.

## Scope and provenance

The source for the English course was the public Chinese library. [Google Translate](https://translate.google.com/) assisted with first drafts of the teaching text. The interface, case titles, learning objectives, opening scenarios, primary decision prompts and choices, guided exercises, variable descriptions, assignment materials and guidance summaries received separate editorial passes. Checks covered missing text, units, selected numeric statements and wording that could reveal an answer. This work is not a line-by-line independent expert review. Some long case narratives and reference summaries remain machine-assisted. Refer to the linked, dated sources for scientific or regulatory interpretation.

The text ships as static assets, with no translation service at runtime. Learner records, answer files and draft text were never used as translation inputs. The source pins in `library/evidence/versions.json` track the original cases and source records. They do not certify translations. Most archived engineering reports and source-review records remain in Chinese.

The [clinical terminology review](english-review.md) records the follow-up comparison, shared source corrections and the scope of the automated checks.

## Where to edit

| Material | Source and English rendering |
| --- | --- |
| Browser entry, switch and errors | `index.html`, `web/src/App.tsx`, `web/src/i18n.tsx` and `web/src/i18n/errors.ts` |
| Course listings and tracks | `web/src/data/curriculumTracks.ts`, `web/src/i18n/tracks.ts` and the generated summary index |
| Case content | `library/cases/` and one `library/english/cases/Cxx.json` per case |
| Guidance, precedents, playbooks and review log | Separate text files in `library/english/` matching the four compiled reference collections |
| Assignments, feedback and downloads | `library/assignments/`, `library/courseArtifactsEnglish.ts` and `library/artifactDelivery.ts` |
| Model labels and output | `web/src/components/simulators/` and `web/src/engine/` |
| Structural and browser checks | `scripts/validate_english.ts`, `tests/*Locale*.test.ts`, `tests/englishContent.test.ts`, `scripts/check_languages.py`, `scripts/check_visual.py` and `scripts/check_exercises.py` |

## Changing a lesson

1. Edit the original case or reference. Preserve IDs and numerical values unless the scientific change requires otherwise. Follow the [evidence review procedure](../teaching/source-review.md) and the question revision rules for changes to decision text.
2. Edit the matching `strings` map. Keys are dot-separated paths into the parsed source, including zero-based array indices. A path ending in `Zh` keeps its schema name in both views. Only Chinese-containing text leaves can be overridden. For example, `act3Quantitative.guidedExperimentsZh.0.task.checks.0.labelZh` is the first reading label. Numeric values and tolerances stay in the source. Preserve the order and meaning of alternatives, uncertainty, inequality signs, units, dates, drug names and attribution. Keep translations of options free of fixed letters or answer hints.
3. Run `npm run validate:library`. It rejects missing, empty, unexpected or stale translations. Each `sourceHash` covers the sorted array of source path and original text pairs, serialized with `JSON.stringify` and hashed with SHA-256. Compare changed source passages with their translations before recording the new hash printed by validation. When reference order changes, review every affected index. Preserve code and nontext fields.
4. Run the checks below. The loader fetches a case or reference collection and its text together. The catalog loads compact metadata. To keep React controls stable, only translate immutable library objects and never use the chosen language as a React key for a lesson, simulator or form.

```bash
npm run verify:all
npm run test:e2e
python3 scripts/check_languages.py dist
for lang in en zh
do
  python3 scripts/check_visual.py dist --language "$lang"
  python3 scripts/check_visual.py dist --language "$lang" --simulators
  python3 scripts/check_exercises.py dist --language "$lang"
done
```

The browser checks cover the English default, saved preference, blocked storage, answers and scores, completion, simulator changes, in-progress readings, worksheet text, campaign stage, reference search and invalid links. Layout checks exercise mobile through desktop widths and both color themes. Numerical checks use the original case values and tolerances in both languages. The English content test also compares common PK units and explicit value–unit pairs within the same paragraph, including doses, concentrations and clearance. It accepts grouped English doses such as “10 and 30 mg”. It flags specific terminology errors, including confusing a randomized comparison of two doses with doubling a dose or ADA assay drug tolerance with clinical drug resistance. The checks do not confirm the direction of an effect, all mathematical notation, or which study arm a number belongs to. Review these against the source when editing.

## Source corrections made during localization

The comparison base was `002bd22`. The five changed source records were compared against the original prompts, feedback and cited scope. None changes the external references, scoring keys, simulation parameters or executable code. The evidence comparison pins advance only for these records. The corrections to five question texts are bound to the exact before-and-after signatures in `scripts/check_question_revisions.ts`, so existing attempts stay current.

| Case | Correction |
| --- | --- |
| C56 | 13 mg daily for 14 days totals 182 mg, close to the 180 mg comparison dose. |
| C57 | Enrollment rises from 24 to 60 or 56 in the respective alternatives. Under identical independent per-child information and an invertible information matrix, the 24-to-60 RSE ratio is approximately √(24/60). A larger sample alone cannot improve the condition number. Pediatric exclusivity remains conditional. |
| C69 | 19.4 mg divided by four is 4.85 mg, which rounds to 5 mg. The option still tests the limitations of affinity-only scaling. |
| C70 | Attribute the conflicting values to the project email. Remove the erroneous ratio and an absolute physiological claim from the prompt. |
| C118 | With the displayed values, −43.1 − (−70.1) gives 27.0 percentage points, in agreement with the existing check. |
