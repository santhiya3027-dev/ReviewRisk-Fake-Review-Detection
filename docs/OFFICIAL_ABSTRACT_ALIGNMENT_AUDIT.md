# ReviewRisk – Official Abstract Alignment Audit

> **Historical snapshot (12 December 2026):** The counts and environment findings below reflect that audit. For current tests, dependency audit availability, and release readiness, use [TESTING_REPORT.md](TESTING_REPORT.md), [FINAL_ACCEPTANCE_REPORT.md](FINAL_ACCEPTANCE_REPORT.md), and [ACADEMIC_RELEASE_AUDIT_2026-12-14.md](ACADEMIC_RELEASE_AUDIT_2026-12-14.md).

**Audit date:** 12 December 2026<br>
**Project:** ReviewRisk – AI-Powered Fake Review Detection and Sentiment Analysis System<br>
**Institution:** Annamalai University, Faculty of Engineering and Technology, Department of Computer Science and Engineering<br>
**Project root:** `F:\downloads\fake-review-detection-system-main\fake-review-detection-system-main`<br>
**Alignment score:** **89/100**

## Executive summary

The implemented application substantially matches the submitted abstract as a local web system for manually submitted review text, CSV batches, corpus-label prediction, independent sentiment analysis, and persistent history. The actual code supports the central claims. It does **not** connect to e-commerce, restaurant, hotel, or service platforms to collect live reviews; those sectors are the motivation/use case, while users supply review text or CSV files. The project must not be presented as a live multi-platform integration.

The authenticity training target remains binary: Salminen **CG = Computer Generated (0)** and **OR = Original Review (1)**. “Suspicious” is a validation-calibrated uncertainty/abstention display category, not a third trained class. The default serving model is calibrated Linear SVM; Logistic Regression and Random Forest are baselines, and local DistilBERT is an evaluated alternate. Sentiment uses VADER independently. Its stored Neutral F1 is only **0.0649** (macro-F1 **0.4206** overall), so the output works but Neutral performance is weak.

The detailed score is below. Existing project files, models, data, database and Git history were not changed. This audit created only this requested report; no application implementation or functionality was modified. Test evidence is from the most recent audit run recorded in `docs/FINAL_100_PERCENT_PROJECT_AUDIT.md` and the current stored artifacts; tests were not rerun in this task.

## Phase 4 verification update (16 December 2026)

The requirement-by-requirement discussion and 89/100 alignment score above are the **12 December historical snapshot**. The following current evidence supersedes its test counts and the snapshot's statement that model-linked SVM explanations were not implemented:

- Fresh regression: backend **30 passed**, frontend **10 passed**, TypeScript passed, ESLint passed with 7 warnings, production build passed, and Playwright **4/4 passed with exit code 0**. The full commands, Chrome details, screenshot location, and diagnostics are in [`TESTING_REPORT.md`](TESTING_REPORT.md).
- Real browser testing used Chrome 158.0.8127.108 with live FastAPI and Vite, generated credentials, and an isolated SQLite database. The mobile dashboard was captured after the closed drawer transition settled; its sidebar was offscreen, the overlay was absent, the page did not overflow horizontally, and a chart remained within the 390 px viewport.
- The serving calibrated Linear SVM now returns directional TF-IDF × `LinearSVC` coefficient contributions, averaged per feature over fitted calibration-fold estimators. The result page labels these as raw margins, separate from calibrated probabilities. Heuristic observations remain separate. These contributions are model-linked but do not establish causation.
- The demo-shop's six external Unsplash requests could not resolve in this environment. All six cards displayed the existing local icon/text fallback; the page layout remained usable. The requests still appear as browser-console/network errors, so offline presentation has a documented cosmetic limitation.
- The repository does not contain the exact submitted/approved abstract text; it contains this alignment audit and the architecture description. This comparison can verify the implementation against the requirements summarized here, but exact sentence-level approval alignment needs the original abstract document.
- No npm or Python vulnerability scan was rerun for Phase 4. The dated dependency-audit evidence and its network/tooling limitations remain in the academic-release and testing reports; this phase does not imply zero current advisories.

The final browser run saved 14 screenshots and four diagnostics files under `.demo-runtime/phase4-e2e-94623b917f084cd391901f2f263f90b3/`. The alignment score above is not recalculated by this testing pass. It measures the abstract-specific rubric, while the current overall project progress estimate is reported separately in the Phase 4 completion response.

## Status definitions

- **IMPLEMENTED AND VERIFIED** — source exists and a relevant automated or browser test exercised it.
- **IMPLEMENTED BUT NOT FULLY VERIFIED** — source exists, but an aspect has not been exercised end to end.
- **PARTIALLY IMPLEMENTED** — some of the abstract promise exists, but its scope or method is narrower.
- **DOCUMENTATION ONLY** — claimed in documentation without corresponding implementation evidence.
- **NOT IMPLEMENTED** — no implementation was found.
- **UNVERIFIABLE** — repository evidence cannot establish the claim.

## Requirement-by-requirement comparison

| # | Abstract requirement | Actual implementation and exact evidence | Supporting verification | Status |
|---|---|---|---|---|
| 1 | Web application identifies potentially fake/misleading reviews and analyzes sentiment | React routes in `frontend/src/App.tsx`; review screen in `frontend/src/pages/DetectPage.tsx`; API-backed result in `frontend/src/components/ResultDisplay.tsx`. The system predicts Salminen corpus classes and separate VADER sentiment; it does not prove deception. | `frontend/e2e/reviewrisk.spec.ts`: individual prediction and sentiment scenario; `frontend/src/test/ReviewRiskResults.test.tsx`. | **IMPLEMENTED AND VERIFIED** |
| 2 | Address reviews across e-commerce, restaurants, hotels, service platforms | User can type/paste review text and provide a category; CSV allows rows and optional category. No platform API clients, credentials, web scraping, account connection, or live ingestion were found. Restaurants/hotels/services are a general motivation, not integrated sources. | E2E uses user-entered synthetic reviews and uploaded CSV; no integration test or connector exists. | **PARTIALLY IMPLEMENTED** |
| 3 | NLP and ML for authenticity and sentiment | `ml/preprocess.py::normalize_review` performs Unicode NFKC and whitespace normalization, preserving punctuation/case. `ml/features.py::make_tfidf` builds train-fitted word/bigram TF-IDF. `ml/embeddings.py::embed_texts` computes masked-mean DistilBERT embeddings. Authenticity models are separate from `ml/sentiment.py::analyze_sentiment` (VADER). | `tests/test_ml.py`: preprocessing, TF-IDF, embeddings, model inference, sentiment labels. | **IMPLEMENTED AND VERIFIED** |
| 4 | Individual and dataset/batch review processing | `POST /detect-review` and `POST /analyze-csv` in `backend/main.py`; CSV validates `.csv`, size, row count, required `text`/`text_` column, blank text, and review length. `CsvAnalyzerPage.tsx` shows returned row/aggregate results and downloads detailed CSV. | Backend `tests/test_api.py`; browser CSV batch/export/error and individual scenarios in `frontend/e2e/reviewrisk.spec.ts`. | **IMPLEMENTED AND VERIFIED** |
| 5 | Patterns, length, punctuation, repetition, promotional language, TF-IDF, embeddings | Explicit engineered Random Forest inputs in `ml/features.py::linguistic_features`: character length, word count, lexical diversity, repeated-word rate, repeated-bigram rate, `!` and `?` rates, uppercase rate, promotional-term count. The text-classifier Random Forest combines those nine values with 128 hashed word/bigram features in `ml/train_baselines.py` and `ml/baseline_predict.py`. TF-IDF learns sparse token/bigram weights for LR/SVM. DistilBERT embeddings are explicit in `ml/embeddings.py`; tokenizer-based classification is in `ml/predict.py`. Repetition and promotional explanations are separately rule-generated in `backend/main.py::generate_explanations`. | ML feature, baseline-loader, embedding and prediction tests in `tests/test_ml.py`. Explanations are not comprehensively asserted by browser E2E. | **IMPLEMENTED AND VERIFIED** for extraction/inference; explanation influence is **IMPLEMENTED BUT NOT FULLY VERIFIED** |
| 6 | Logistic Regression, SVM, Random Forest and advanced NLP models | `ml/train_baselines.py` fits Logistic Regression, a sigmoid-calibrated LinearSVC, and Random Forest; saved artifacts are under `models/baselines/`. DistilBERT is loaded from `models/fake_review_bert/` and evaluated by stored `models/results/distilbert_evaluation.json`; no current fine-tuning claim is made. `ml/predict.py::predict_review` defaults to `tfidf_linear_svm_calibrated`, and `backend/main.py` selects thresholds from the corresponding saved report. | Tests load each baseline and DistilBERT; latest E2E exercised SVM serving. Saved model comparison report records held-out metrics. | **IMPLEMENTED AND VERIFIED** |
| 7 | Likely Genuine, Suspicious, Likely Fake; retain corpus class meanings | `ml/authenticity.py::classify_authenticity` maps probability below/above validation bounds to Genuine/Fake and the inclusive middle to Suspicious. `ml/thresholds.py::conformal_abstention_band` derives baseline bounds from calibration rows. Stored SVM bounds: P(CG) 0.325475–0.674525. `ml/data_pipeline.py::LABEL_MAP` is CG 0, OR 1. The API and UI explain these corpus meanings and limitations. | Unit boundary tests in `tests/test_ml.py`; E2E asserts all three labels and CG/OR note. | **IMPLEMENTED AND VERIFIED** |
| 8 | Separate risk and confidence | `ml/authenticity.py`: risk = `100 × P(CG)`; confidence = `100 × max(P(CG), P(OR))`, rounded to one decimal. `ResultDisplay.tsx` labels risk as CG probability and displays model confidence separately. Default SVM is calibrated; DistilBERT uses a saved validation temperature. Logistic Regression uses native logistic probabilities, and RF uses native tree probabilities; conformal thresholds do not calibrate those probabilities. | API result tests and frontend result tests check fields/rendering; browser E2E confirms both labels display. | **IMPLEMENTED AND VERIFIED** for default SVM; **PARTIALLY IMPLEMENTED** for calibration semantics of alternate LR/RF serving configurations |
| 9 | Positive, Negative, Neutral sentiment, separately from authenticity | `ml/sentiment.py::analyze_sentiment` uses VADER compound thresholds (>= .05 positive, <= -.05 negative, otherwise neutral). `backend/main.py::analyze_one` calculates it independently after authenticity. Batch aggregate includes sentiment counts; `_persist` stores sentiment and score. `ResultDisplay.tsx` renders sentiment. | ML unit tests and E2E positive/negative/neutral cases; CSV E2E verifies batch sentiment counts; backend tests verify API/persistence. Stored evaluation JSON matches macro-F1 .4206 and Neutral F1 .0649. | **IMPLEMENTED AND VERIFIED**; quality limitation disclosed |
| 10 | Highlight characteristics influencing a prediction | `backend/main.py::generate_explanations` emits short-review, promotional-language, punctuation, repeated-vocabulary/phrase, and model-class/uncertainty explanations. These are heuristic observations and class/uncertainty explanations—not SHAP, LIME, token attribution, or feature importance from the specific prediction. Most indicators do not causally determine the classifier output. | API returns `explanations`; an in-process live SVM analysis returned promotional/class explanation text. E2E and tests do not comprehensively verify every explanation type. | **PARTIALLY IMPLEMENTED** |
| 11 | React UI for submission, results, sentiment, batch | `frontend/src/App.tsx`, `pages/DetectPage.tsx`, `components/ResultDisplay.tsx`, `pages/CsvAnalyzerPage.tsx`, `lib/api.ts`. Axios client calls FastAPI; result DTOs distinguish dataset probabilities, authenticity, risk, confidence and sentiment. | Nine frontend tests; four real Chromium scenarios, including review and CSV. | **IMPLEMENTED AND VERIFIED** |
| 12 | FastAPI requests, preprocessing, predictions, database | `backend/main.py`: FastAPI app, Pydantic validation, individual/batch routes, calls `ml.predict.predict_review`, `ml.sentiment.analyze_sentiment`, and SQLAlchemy persistence. Preprocessing for model input is in `ml/preprocess.py`/`ml/baseline_predict.py`. Admin endpoints are guarded with `Depends(require_admin)`. | Active backend tests (26 passed in latest audit), API integration tests, and real browser-to-backend E2E. `/health` and `/docs` are provided by FastAPI. | **IMPLEMENTED AND VERIFIED** |
| 13 | Store analyzed records, predictions, confidence and sentiment; history/aggregates | `backend/database.py::ReviewLog` stores review text, prediction/probabilities, authenticity, risk, confidence, sentiment/score, explanations, duplicate hash, model identity, batch and timestamp. `backend/main.py::_persist`, `/review-logs`, `/batch-history`, `/analytics/summary` implement insert/retrieval/aggregate. `AdminLogsPage.tsx` provides filters and pagination; `AdminDashboard.tsx` renders aggregates/charts. | Backend storage/filter/pagination/aggregate tests and E2E dashboard/history/export. Local `reviews.db` is structurally intact but has **0 rows**; implementation exists independently of current stored history. | **IMPLEMENTED AND VERIFIED**; local data is empty |
| 14 | Improve trust; assist customers, businesses, administrators | The local tool can screen text against the Salminen CG/OR corpus task and provide history/aggregate views. It cannot verify truth, intent, reviewer identity, or actual platform policy violations; there is no external business/platform integration. | Supported by implemented workflows, but impact on trust or user outcomes has not been empirically evaluated. | **PARTIALLY IMPLEMENTED** |

## Technical distinctions and actual ML results

### Preprocessing, features, and representation

- Cleaning is conservative Unicode normalization and whitespace compaction; punctuation and casing are preserved for style features. No stemming/lemmatization pipeline was found.
- TF-IDF is a train-fitted 1–2 gram representation, max 100,000 features, used with Logistic Regression and calibrated Linear SVM.
- Random Forest uses 128-dimensional hashed word/bigram text plus nine separately engineered linguistic features. Do not describe those nine features as part of TF-IDF.
- DistilBERT classification tokenizes text; `embed_texts()` separately exposes masked-mean 768-dimensional embeddings. A test verifies shape and finite values.
- Tokenization is explicitly part of DistilBERT. The classical TF-IDF path relies on scikit-learn tokenization; it does not use a separate learned tokenizer.

### Models, serving, and score interpretation

The saved Salminen test report records macro-F1: Logistic Regression 0.9302, calibrated Linear SVM 0.9452, Random Forest 0.8451, DistilBERT 0.5027. The configured default and actual E2E serving model is calibrated Linear SVM. DistilBERT is locally restored and usable, but materially weaker on the stored held-out split; it is not the serving default. Metrics are for the same held-out Salminen partition, not evidence of cross-platform generalization.

CG is Computer Generated and OR is Original Review in the source corpus. Neither is universal proof of fraud or authenticity. The three displayed authenticity states do not imply three supervised labels. The middle state is an uncertainty/abstention region. Sentiment uses only text and is not an authenticity feature. Rating-derived sentiment evaluation labels are weak proxies, especially for neutral ratings.

### Explanations

Explanations are transparent heuristics and model-output descriptions. Indicators such as promotional terms and repeated punctuation are not necessarily features used by the selected SVM; the Random Forest has its own engineered features, but the explanations are not derived from its feature attribution. Therefore describe the UI as providing **heuristic explanatory observations**, not causal reasons or model explainability.

## Testing and verification evidence

Latest recorded checks from the preceding complete audit (12 December 2026):

| Check | Result |
|---|---|
| Backend `python -m pytest tests --import-mode=importlib` | 26 passed. Active test directory only; older docs claiming 52 are stale. |
| Frontend `npm test` | 9 passed. |
| `npx tsc --noEmit` | Passed. |
| `npm run lint` | Passed, 0 errors and 7 warnings. |
| `npm run build` | Passed. |
| Chromium E2E | 4 passed, exit code 0, using real React + FastAPI and a temporary DB. Tests include three authenticity outputs, three sentiment examples, batch upload/errors/export, dashboard/history/authentication and responsive checks. |
| Python `pip check` | No broken requirements. |
| npm security audit | Failed with 19 advisories (14 moderate, 3 high, 2 critical); not a feature test but a release security issue. |

Browser tests use synthetic inputs, not independently labeled scientific test examples. They prove the routes and presentation work for those fixtures; they do not validate real-world fraud accuracy. No live external platform connection was tested because none exists.

## Alignment score

| Area | Marks |
|---|---:|
| Web application and user interface | 9/10 |
| Individual and batch review analysis | 10/10 |
| NLP preprocessing, TF-IDF and embeddings | 13/15 |
| ML classification and algorithms | 14/15 |
| Authenticity categories, risk and confidence | 13/15 |
| Sentiment analysis | 9/10 |
| Prediction explanations | 3/5 |
| FastAPI and database functionality | 10/10 |
| Testing, reliability and documentation | 8/10 |
| **Total** | **89/100** |

The testing/documentation category reflects passing active backend/frontend suites, TypeScript/lint/build checks, and four real Chromium scenarios. Two marks are deducted for stale formal reports (including the backend test count and old fixed ports) and incomplete coverage of explanation/date-filter details. Security audit findings are described separately and do not mean the feature test suite failed. The score distinguishes feature completeness from research performance.

## Implemented, partial, and absent

### Implemented and verified

- React pages and FastAPI APIs for manual review and CSV upload.
- Validation, per-row batch predictions, batch sentiment aggregates and downloadable CSV.
- TF-IDF Logistic Regression and calibrated Linear SVM; hashed-text/linguistic Random Forest; restored DistilBERT alternate and embedding extraction.
- CG/OR probability mapping; three-way uncertainty display; separate risk, confidence, sentiment and corpus interpretation.
- SQLite persistence, protected history and analytics, filters, pagination and exports.
- Local browser-to-backend integration and saved evaluation artifacts.

### Partial / limitation

- Cross-domain descriptions are supported by generic text/category inputs, but there are no live platform integrations.
- Explanation output is heuristic, not model attribution.
- Calibration semantics are strongest for default SVM and temperature-scaled DistilBERT; LR/RF native probabilities are not separately calibrated.
- Sentiment Neutral class is weak; DistilBERT metrics are materially weaker than SVM.
- The local `reviews.db` exists and passes integrity checks, but currently contains no review records.
- Admin authentication is a single-admin prototype, not production identity management.
- NPM audit reports high/critical findings; Python vulnerability scanning was unavailable because `pip-audit` is not installed.

### Not implemented / unsupported by evidence

- Live scraping, APIs, or account integrations for e-commerce, restaurants, hotels, or service platforms.
- Evidence that ReviewRisk increases trust or changes customer/business outcomes.
- Model-native feature attribution (e.g. SHAP/LIME) tied to each SVM prediction.
- External Ott evaluation (optional supplementary task in the original project brief; still pending).

## Academic submission readiness

The application is a credible **local academic prototype** that substantially matches the abstract. The abstract should be interpreted as describing the problem domain, not existing integrations. In the report and viva, accurately say that users submit text/CSV; the classifier estimates resemblance to Salminen CG/OR labels; sentiment is independent; explanations are heuristic; Suspicious is abstention; and performance is corpus-specific. Disclose Neutral F1 0.0649, the DistilBERT result, pending Ott evaluation, prototype authentication, and current dependency audit findings.

This audit does not certify public deployment or real-world fraud detection. The project can be demonstrated under supervision on localhost with temporary credentials and a temporary database. Before hand-in, correct stale testing/acceptance documentation so its backend test count, E2E ports, Git state, and split-directory references match the current repository. The prior `docs/FINAL_100_PERCENT_PROJECT_AUDIT.md` remains supporting context; its findings do not replace this abstract-specific comparison.

## Recommendations and next steps

1. Update the academic abstract/report language to distinguish generic review use cases from absent external integrations and to state CG/OR corpus scope.
2. Describe explanations as heuristic indicators unless model-linked attribution is implemented in a later approved phase.
3. Preserve the current dataset/test split. If validating the broad platform claims, run a separate external evaluation with suitable permissions and an explicit harmonization protocol; keep Ott separate.
4. If serving LR or RF, either calibrate with validation-only data and test the serving path, or narrow risk/confidence claims for those modes.
5. Add focused tests for explanation outputs, numeric risk/confidence semantics, and UI date-range filtering when approved.
6. Correct existing stale test reports and release documentation; do not change this audit's recorded historical results.
7. Address dependency and admin-auth security before any public deployment. Do not apply breaking dependency upgrades without regression checks.

**Conclusion:** ReviewRisk genuinely implements most of the submitted abstract's core local application claims. It only partially fulfills the broader cross-platform, explanatory, calibration, and real-world trust implications. The implementation is substantially aligned, but its scope and scientific limitations must be stated exactly as above.
