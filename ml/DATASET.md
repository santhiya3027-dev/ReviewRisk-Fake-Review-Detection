# ReviewRisk dataset notes

## Main corpus

ReviewRisk uses the Salminen et al. fake product review corpus as its main
training dataset. The study describes a corpus of Amazon product review text
with computer-generated reviews and original reviews. The source project links
to the dataset at <https://osf.io/tyue9/> and the paper is:

Salminen, J., Kandpal, C., Kamel, A. M., Jung, S.-G., & Jansen, B. J. (2022).
“Creating and detecting fake reviews of online products.” *Journal of Retailing
and Consumer Services*, 64, 102771. DOI: 10.1016/j.jretconser.2021.102771.

Use the source field names `label` and `text_` (some mirrors expose the text as
`text`). `category` and `rating` are retained as metadata when supplied.

## Label meaning

The mapping used by the preparation pipeline is explicit and does not claim
universal fraud truth:

| Source label | Meaning | Internal `label_id` |
| --- | --- | ---: |
| `CG` | Computer Generated | 0 |
| `OR` | Original Review | 1 |

`OR` is the dataset's original/human-review class; it is not proof every item
is honest. `CG` identifies generated text; it is not proof of fraudulent
intent. The corpus is binary. “Suspicious” is not a source label and must be
derived later from model uncertainty, with a documented calibration rule.

## Validation and splitting

The source CSV used for current prepared splits is stored at
`data/raw/fake_reviews_dataset.csv`. CSVs are excluded by `.gitignore`, so the
15 MB review data is not intended to be committed. SHA-256:
`ea03422988824bc917b5f7217e3867e27b597c647d5261adfae73cd7a85e1e1a`; size:
15,324,616 bytes. The official OSF record metadata attaches a CC BY 4.0
license. Cite Salminen et al. and attribute the OSF record; confirm applicable
source-platform terms before redistribution.

The verified file has 40,432 rows, balanced labels (20,216 each), no missing
values, no blank review text, 12 exact duplicate rows after the first, 27
normalized duplicate review texts after the first, and zero conflicting
normalized texts. Columns: `category`, `rating`, `label`, `text_`; review text
is plain text with punctuation/casing retained. Ratings and categories are
metadata, not prediction targets. Run from the repository root:

```powershell
python -m ml.data_pipeline path\to\fake_reviews_dataset.csv
```

The command reports actual row count, per-column missing values, blank text,
unknown labels, class counts, exact duplicate rows, duplicate normalized
review texts, and text with conflicting labels. It stops if required text or
labels are invalid, or if a repeated normalized text has conflicting labels.
Exact and normalized-text duplicates are removed. The remaining text is
grouped with deterministic 64-permutation MinHash over word trigrams; 16 LSH
bands find candidate pairs and exact trigram Jaccard >= 0.85 confirms a group
edge. StratifiedGroupKFold keeps each detected group in one split (20 folds,
three folds each for validation and test where data size permits), yielding
approximately 70/15/15 partitions. This approximate LSH pass can miss semantic
paraphrases and does not claim to detect all near duplicates. Pass `--seed` or
`--output-dir` to change split settings; `validation_report.json` records the
method and counts. For the verified source, the exact-deduplicated 40,405 rows
formed 105 confirmed near-duplicate pairs in 74 groups (largest group 6), with
zero group-label conflicts; resulting splits were 28,282 train, 6,061
validation and 6,062 test (seed 42).

## Supplementary evaluation

Keep Ott et al.'s Deceptive Opinion Spam Corpus separate from training. It
contains truthful/deceptive hotel reviews and uses a different label definition
and domain. Use it only as a supplementary cross-domain evaluation set unless a
separate label harmonization protocol is approved and documented.

## Source and licensing

Primary dataset record: <https://osf.io/tyue9/>. Study and citation:
<https://doi.org/10.1016/j.jretconser.2021.102771>. Cite both when using the
corpus. The article and dataset license records are distinct; this project
relies on the dataset-level OSF license metadata, not assumptions based on the
article. Retain attribution and confirm applicable platform terms before
publishing or redistributing the review CSV.

Supplementary corpus source: <https://myleott.com/op_spam_v1.4.zip>. Cite Ott
et al. and follow the corpus's own terms if it is used. Keep its text and
evaluation results separate from the main corpus.
