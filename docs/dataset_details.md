# Dataset source, labels, and audit

The main training data is the Salminen et al. fake product review corpus,
obtained from its official OSF project record: <https://osf.io/tyue9/>. The
record title is *Fake Reviews Dataset*. The associated paper is Salminen,
Kandpal, Kamel, Jung and Jansen (2022), “Creating and detecting fake reviews of
online products,” *Journal of Retailing and Consumer Services*, 64, 102771,
DOI [10.1016/j.jretconser.2021.102771](https://doi.org/10.1016/j.jretconser.2021.102771).
The OSF dataset record metadata attaches a CC BY 4.0 license. Provide
attribution and follow any applicable underlying source-platform terms; do not
assume the paper's license alone grants rights to review data.

The verified CSV is 15,324,616 bytes with SHA-256
`ea03422988824bc917b5f7217e3867e27b597c647d5261adfae73cd7a85e1e1a`.
Columns are `category`, `rating`, `label`, and `text_`. `text_` is unstructured
review prose, preserving case and punctuation. Label counts are CG 20,216 and
OR 20,216. No row has missing values or blank text. There are 12 exact duplicate
rows after the first, 27 duplicate normalized review texts after the first,
and zero normalized-text label conflicts.

| Source label | Meaning | Internal class |
| --- | --- | ---: |
| CG | Computer Generated | 0 |
| OR | Original Review | 1 |

These are dataset labels, not universal indicators of fraud or truth. Ratings
and category are retained as metadata and are not the authenticity target.

With seed 42, exact and normalized duplicate texts are removed. A deterministic
word-trigram MinHash/LSH pass then forms groups for candidate near duplicates;
candidate pairs are confirmed using Jaccard >= 0.85 and grouped before
StratifiedGroupKFold partitioning. The audit found 105 qualifying pairs across
74 groups, with no conflicting labels among those groups. The generated split
has 28,282 training / 6,061 validation / 6,062 test reviews. Label counts are
train 14,133 CG / 14,149 OR; validation 3,028 CG / 3,033 OR; test 3,029 CG /
3,033 OR. The split report records grouping and overlap-prevention details in
`data/splits/validation_report.json`. LSH is an approximate candidate search;
this is not semantic paraphrase detection. No synthetic review records are
used. Dataset audit notes are also kept in `ml/DATASET.md`.

The Ott Deceptive Opinion Spam Corpus is separate supplementary evaluation
data with hotel-domain truthful/deceptive labels. Do not merge it with CG/OR
unless a written harmonization protocol is established.
