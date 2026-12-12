# ReviewRisk methodology

## Dataset and target

The primary corpus is the Salminen et al. fake product review dataset from
OSF (`https://osf.io/tyue9/`), licensed CC BY 4.0 in the OSF record. Its source
labels are retained: CG = Computer Generated = 0, OR = Original Review = 1.
These labels describe the corpus task and are not universal fraud/authenticity
ground truth. Dataset citation and current audit appear in
[`dataset_details.md`](dataset_details.md).

## Preparation

`ml.data_pipeline` validates `label` and `text_` (accepts `text` as an alias),
counts missing and blank values, unknown labels, duplicate rows and normalized
duplicate text, and rejects conflicting exact duplicate labels. Exact normalized
duplicates are removed. Word-trigram MinHash/LSH candidate pairs are checked
with exact Jaccard and grouped at >=0.85 before StratifiedGroupKFold splitting;
original review wording remains intact for model input. Seed 42 was used for
the current grouped split. The LSH pass is approximate and only prevents
cross-split leakage among detected groups. Vectorizers fit on train only.

## Models and evaluation

The baseline runner fits word/bigram TF-IDF + Logistic Regression, calibrated
Linear SVM, and Random Forest over 128 hashed word/bigram features plus nine
simple linguistic features (fixed-dimensional hashing avoids fitting a second
vocabulary). It serializes model artifacts and writes
accuracy, balanced accuracy, macro precision/recall/F1, per-class metrics,
confusion matrix, Brier score, fitting time and test inference time. The
existing DistilBERT is not retrained; its scalar temperature and abstention
boundaries are fitted on validation only and its final report is evaluated on
the untouched test split.

The final test split is not used for training, model selection, threshold
selection, or calibration. `ml.select_model` partitions the validation rows by
duplicate group: one fixed fold selects among the four models and remaining
groups calibrate baseline uncertainty. Check `models/results/` for current
reports; absence of a report means the experiment has not run.

## Three-way display

There are only two supervised labels. Likely Genuine and Likely Fake reflect
the model's OR and CG probability regions. Suspicious is a validation-derived
abstention state, never a gold training class. For baseline models, a fixed
stratified-group fold selects the serving classifier; the other validation
groups calibrate split-conformal prediction sets at 10% nominal miscoverage.
The two-class probability interval where the conformal set is empty or contains
both classes maps to Suspicious. For the selected SVM, the saved bounds are
P(CG) 0.325475–0.674525, calibrated on 5,454 validation rows. Observed
calibration coverage was 0.9003; this is not held-out test performance or a
guarantee under domain shift. DistilBERT retains its separately documented
temperature and bootstrap-threshold procedure. Risk score is 100 × calibrated
P(CG); confidence is 100 × max(P(CG), P(OR)). Neither is a factual guarantee.

## Independent sentiment

VADER's lexicon/rule-based analyzer produces a compound sentiment score and
Positive / Negative / Neutral class independently from authenticity. Standard
VADER boundaries are used: compound >= 0.05 positive, <= -0.05 negative,
otherwise neutral. Sentiment must not be interpreted as review-authenticity
evidence. This is not a rating-derived trained classifier.

Evaluation compares VADER's text-only output against weak labels derived from
the held-out Salminen ratings (1–2 Negative, 3 Neutral, 4–5 Positive). Ratings
are evaluation labels only, never sentiment model inputs. This is an imperfect
proxy for expressed text sentiment; the test accuracy was 0.7593 and macro-F1
0.4206, with Neutral F1 0.0649. Full results are in
`models/results/sentiment_evaluation.json`.

## Reproduction

```powershell
.\.venv\Scripts\python.exe -m ml.data_pipeline data\raw\fake_reviews_dataset.csv --seed 42
.\.venv\Scripts\python.exe -m ml.train_baselines --seed 42
.\.venv\Scripts\python.exe -m ml.evaluate_bert --seed 42 --batch-size 32
.\.venv\Scripts\python.exe -m ml.select_model
.\.venv\Scripts\python.exe -m ml.evaluate_sentiment
```

Training uses a fixed seed. Exact software versions are in
`backend/requirements.txt`; record CPU/GPU and runtime when presenting results.
