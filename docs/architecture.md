# ReviewRisk architecture

## Abstract and problem

ReviewRisk is a web application for studying whether customer review wording
resembles computer-generated or original text in the Salminen et al. corpus.
It also reports an independent sentiment estimate, language observations,
uncertainty, and a historical record. Corpus labels are proxies for the study's
task; CG is not proof of fraud and OR is not proof that a review is honest or
factually true.

## Objectives and proposed system

- Analyze one review or a bounded CSV batch.
- Compare interpretable TF-IDF baselines and a restored DistilBERT classifier.
- Show corpus class probabilities, a CG-derived risk score, model confidence,
  an uncertainty category, and separate sentiment.
- Store analysis records in SQLite and display historical summaries.
- Keep data preparation and model evaluation reproducible and leakage-aware.

## Existing system and proposed system

The starting Fake Review Detection System provided a binary review-classification
application with a React client and FastAPI service. A binary prediction alone
does not communicate uncertainty or distinguish a class score from evidence of
fraud or truth. ReviewRisk retains that client/server foundation and adds a
validation-calibrated abstention state, explicit CG/OR meanings, independent
sentiment output, bounded CSV analysis, persistent history, model comparison,
and documented data-quality controls. It remains a research and demonstration
aid, not a production fraud-adjudication service.

## Components

```text
React + TypeScript + Vite
       | JSON / multipart CSV
FastAPI (validation, analysis orchestration, history)
       |                    | 
ML modules               SQLAlchemy
DistilBERT, baselines,    SQLite (reviews.db)
VADER sentiment, features
```

The React client is under `frontend/src`; API routes live in
`backend/main.py`. The validation-selected default is the calibrated Linear
SVM; `REVIEWRISK_CLASSIFIER` can select another saved baseline or the restored
DistilBERT. Classifiers load from project-relative paths, and Transformers
loading is local-only.
The Salminen preprocessing and near-duplicate-grouped split tool is `ml/data_pipeline.py`.
Baseline training is `ml/train_baselines.py`, and DistilBERT validation
calibration/held-out evaluation is `ml/evaluate_bert.py`.
`ml.select_model` selects on a fixed stratified-group validation fold and
calibrates baseline abstention thresholds on the remaining validation groups;
it does not train models or access test rows.

## Data flow

1. The API checks text length or CSV size, schema, row count, and blank rows.
2. The configured classifier returns class probabilities; the calibrated SVM
   is used by default. DistilBERT uses its validation-fitted temperature.
3. Class 0 maps to CG, Computer Generated; class 1 maps to OR, Original Review.
4. Baseline split-conformal prediction sets distinguish likely classes from
   an uncertainty interval. An empty or multi-class set is displayed as
   Suspicious. This is a validation-calibrated decision aid, not a third
   trained class. DistilBERT retains its separately documented bootstrap
   threshold interval.
5. VADER computes positive/negative/neutral sentiment independently.
6. The API calculates stylistic observations and stores each result with its
   classifier identity and (for CSV uploads) batch ID.

## Prediction explanations

For the serving calibrated Linear SVM, `ml/baseline_predict.py` calculates
per-term contributions as the review's TF-IDF value multiplied by the
underlying binary `LinearSVC` coefficient. Negative signed values point toward
class 0 (CG); positive values point toward class 1 (OR). Because
`CalibratedClassifierCV` contains multiple fitted estimators, the UI reports
the mean per-feature raw-margin contribution across those fold estimators.
The displayed values are not calibrated probabilities, causal explanations,
or the full decision score (the per-term list does not include its intercept).
Short-text, promotional-language, punctuation, and repetition signals remain
in a separate **Heuristic observations** section. Model-linked contributions
are available for the calibrated SVM path; other classifier structures may
not support them.

## Persistence and privacy

The `review_logs` SQLite table stores input text, corpus class prediction,
probabilities, uncertainty label, risk and confidence, sentiment, explanations,
category, classifier identity, optional CSV batch ID, and creation timestamp.
Database upgrades add columns without dropping prior rows. A pre-migration
backup is kept at `backups/reviews.db.pre-schema-20261210.sqlite`; the latest
additive migration also has `backups/reviews.db.pre-lineage-20261210.sqlite`.
Configure the database path
with `REVIEWRISK_DB_PATH`. The current application stores user-submitted text
locally; deployers should disclose retention and access controls appropriate
to their environment.

## Security and limitations

CSV uploads are limited to 10 MB / 5,000 rows and each review to 10,000
characters. CORS is restricted to local development origins by default and can
be configured with `REVIEWRISK_CORS_ORIGINS`. Admin history and aggregate APIs
require the environment-configured bearer session described below. This is
prototype-level access control; deploy only behind an appropriately secured
service. The corpus is product-review text, so domain
shift, generation style, language, class prevalence and calibration can all
change performance. Sentiment is lexical and can miss sarcasm, context, and
domain-specific meaning.

Split preparation uses exact normalized duplicate removal and approximate
word-trigram MinHash/LSH groups (confirmed at Jaccard >=0.85) to reduce detected
near-duplicate leakage. It is not semantic paraphrase detection. Separately,
the live history duplicate signal compares Unicode-normalized, case-folded,
whitespace-collapsed text hashes against stored history. It reports only an
exact normalized match (0 or 1) and does not affect model probabilities.

The admin login uses credentials configured through
`REVIEWRISK_ADMIN_USERNAME` and a PBKDF2-SHA256
`REVIEWRISK_ADMIN_PASSWORD_HASH` (generate with
`python -m backend.hash_admin_password`). The API issues
an eight-hour in-memory bearer token for history and aggregate routes; tokens
are cleared when the backend restarts. The React client holds that token in
session storage. Login is limited to five failed attempts per client address
per 60-second window and responds with HTTP 429 plus `Retry-After`. Tokens are
revoked on logout in the active process. These controls are in memory and do
not synchronize across multiple workers or restarts. This remains a
single-admin prototype without roles, shared session storage, or a production
identity provider. Use a maintained identity service and shared rate/session
store before deployment.

## Results, future work, and conclusion

On the fixed Salminen held-out test split, the calibrated Linear SVM achieved
0.9452 accuracy and 0.9452 macro-F1. This result describes only that corpus
partition. The restored DistilBERT checkpoint achieved 0.5836 accuracy and
0.5027 macro-F1 under the same test protocol, so the Linear SVM is the selected
serving model. VADER sentiment achieved 0.4206 macro-F1 against rating-derived
weak labels; Neutral-class F1 was 0.0649. These values do not establish
performance on live reviews or other domains. Detailed metrics, calibration,
class supports, and confusion matrices are in [`model_evaluation.md`](model_evaluation.md).

Future work should complete a separately reported Ott deceptive-opinion
evaluation with a documented target mapping and collect human-annotated,
domain-matched sentiment labels (especially neutral examples). Browser-driven
E2E is implemented and the 16 December 2026 Phase 4 run passed all four
scenarios against live FastAPI and Vite using installed Chrome; current test
details and external-image diagnostics are in [`TESTING_REPORT.md`](TESTING_REPORT.md).
Sentiment
thresholds or models should be selected on training/validation data and then
evaluated once on an untouched test set. Production deployment would need
shared rate/session storage, multi-user identity management, hardened token
handling, TLS, and an explicit review-text retention policy.

ReviewRisk demonstrates an end-to-end research prototype for corpus-label
classification, uncertainty communication, independent sentiment estimates,
CSV batch analysis, and local history. Current evidence supports the selected
Linear SVM only on the Salminen held-out split. External Ott evaluation,
stronger sentiment validation, a clean-machine install check, and
production-grade authentication remain outstanding. The project is suitable for a supervised academic
demonstration when these limitations are disclosed, but not for an
unqualified production release.
