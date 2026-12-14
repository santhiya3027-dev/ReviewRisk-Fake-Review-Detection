# ReviewRisk – Final Project Audit

> **Historical snapshot (12 December 2026):** This report's score (80/100), 26-test count, and dependency-scan totals describe that audit only. Current evidence is summarized in [FINAL_ACCEPTANCE_REPORT.md](FINAL_ACCEPTANCE_REPORT.md), [TESTING_REPORT.md](TESTING_REPORT.md), and [ACADEMIC_RELEASE_AUDIT_2026-12-14.md](ACADEMIC_RELEASE_AUDIT_2026-12-14.md). Do not read the advisory count below as a current scan result.

**Audit date:** 12 December 2026<br>
**Audited checkout:** `F:\downloads\fake-review-detection-system-main\fake-review-detection-system-main`<br>
**Audit result:** **80/100**<br>
**Decision:** Core supervised academic demo is functional and evidence-backed. This checkout is not a 100/100 release and is not production-ready. Do not present the old 93% estimate as a current audit score.

## 1. Scope and handling

This audit inspected the existing source, saved models and evaluation files, the active tests, project data, database, documentation, Git metadata, and available dependency security findings. It did not retrain a model, regenerate a dataset split, reset the project database, change Git history, or push to GitHub. The existing four E2E source edits and three pre-existing untracked files were preserved. This report is the only new project file created by the audit. The frontend build and isolated Playwright run generated their ordinary ignored outputs.

Browser testing used a fresh OS-temporary SQLite database and runtime-generated E2E credentials. The repository database currently passes SQLite integrity checking and has zero `review_logs` rows. Its current SHA-256 is recorded below. The backend test fixture uses an in-memory database for its test requests; importing the application also runs the database's idempotent schema initializer. The database's last-write time remains 10 December 2026, before this audit's tests, so there is no evidence the test run wrote to it.

## 2. Score

| Category | Score | Evidence and remaining deduction | Severity / submission effect |
|---|---:|---|---|
| Frontend functionality | **15/15** | Real Chromium workflows passed for landing/navigation, review analysis, all three authenticity outputs, all three sentiment labels, CSV batch/export/errors, dashboard, history/search/category/sentiment filters, pagination, protected navigation, and desktop/mobile layout. Minor coverage gaps remain for date filtering and explanation text in the browser. | Low; no core demo blocker. |
| Backend functionality | **14/15** | FastAPI health/model availability, review and CSV routes, validation, persistence, aggregates, history, and authorization are covered by active tests and browser integration. One point deducted because the test module imports the global database initializer before the in-memory fixture replaces the API session, so future test runs should set a temporary DB path before import. | Medium process-safety issue; current DB integrity is OK and its timestamp predates the test run. |
| ML implementation and reliability | **16/20** | All four classifier paths and embeddings are implemented; the serving SVM and restored DistilBERT load and infer. Saved Salminen metrics, mapping, and split data agree with the implementation. Deductions for weak Neutral sentiment, poor DistilBERT held-out performance, missing Ott external evaluation, and probability calibration semantics for alternate LR/RF serving modes. | Medium research limitation; disclose in the academic presentation. |
| Automated and browser testing | **18/20** | Active backend tests, frontend tests, TypeScript, ESLint, production build, and all four Chromium E2E scenarios passed. Deduction for incomplete browser assertions around explanations/date filters and stale prior testing documentation (which says 52 backend tests). | Low to medium; test evidence is strong, documentation needs correction. |
| Security and data integrity | **4/10** | Password hashing, protected APIs, bounded CSV input, spreadsheet-safe frontend CSV export, DB integrity, data/model hashes, and local LFS integrity were verified. Deductions for a committed fixed E2E test password, 19 npm audit findings including high/critical items, prototype admin controls, and the absence of an installed Python CVE scanner. | High for public/production deployment; not a blocker for a controlled localhost demo using temporary data/credentials. |
| Documentation | **7/10** | Architecture, objectives, methodology, dataset, metrics, API, user manual, demo checklist, release inventory, and 30 viva Q&A exist. Several exact current facts are stale: test count, old fixed ports, nonexistent `data/processed/`, and an assertion that `.git` metadata is absent. `frontend/README.md` is still a Lovable template. | Medium; correct before final hand-in. |
| Deployment and GitHub release | **6/10** | `origin/main` resolves to the same commit as local `HEAD`; local Git LFS objects pass `git lfs fsck`. The four current E2E fixes are uncommitted, three files are untracked, remote LFS object availability was not independently proven by a dry run, and npm vulnerabilities remain. | Medium; review/commit clean changes and verify a fresh clone before hand-in. |
| **Total** | **80/100** | Weighted sum of the categories above. | **Not 100%; not production-ready.** |

The score measures implementation, verification, release hygiene, and documentation against the project scope. It does not grade the model by accuracy alone. Weak model performance is treated as a documented research limitation; missing external evaluation and calibration limitations still reduce evidence quality.

## 3. Repository and implementation audit

### Current structure

The repository has the expected working layers: `backend/` FastAPI/database/security code; `frontend/src/` React pages/components/API client; `ml/` preprocessing, features, training, inference, evaluation, calibration, and sentiment modules; `data/raw/` and `data/splits/`; `models/baselines/`, `models/fake_review_bert/`, and `models/results/`; `tests/`; `docs/`; and `backups/`. The active test directory has exactly `tests/test_api.py` and `tests/test_ml.py`.

No core backend or frontend module is missing for the listed acceptance criteria. `backend/database.py` defines the SQLAlchemy `ReviewLog` model and additive SQLite initializer; a separate `backend/models.py` is not required by this implementation. `ml.predict` dispatches to a distinct baseline loader or the DistilBERT loader; these are complementary paths, not duplicate endpoint implementations. `frontend/src/pages/Index.tsx` is only an alias to `LandingPage` and is not used by the current route table. `frontend/README.md` remains irrelevant starter/template documentation and should be replaced or removed only after approval.

### Feature verification

| Feature | Status and evidence |
|---|---|
| Landing, navigation, demo shop, mobile navigation | **Verified in Chromium.** |
| Individual review analysis | **Verified in Chromium** against the live React + FastAPI + SVM flow. |
| Likely Genuine / Suspicious / Likely Fake | **Verified in Chromium** on controlled synthetic test inputs. These are UI outcomes, not fraud ground truth. |
| Risk and confidence | **Displayed and API-tested.** The live SVM response produced distinct values; the browser asserts both fields are present. |
| Sentiment | **Verified** for Positive, Negative, Neutral example inputs; it is produced independently by VADER. |
| Suspicious characteristics/explanations | **Implemented in backend code and returned in the API.** The browser suite does not assert specific explanation text, so this subfeature is not fully E2E-verified. |
| CSV upload, limits, validation, row results and report | **Verified** through browser and backend tests. E2E processed 52 synthetic rows and checked the downloaded report and missing/blank text-column errors. |
| Dashboard/history/database | **Verified** using E2E-only data: aggregates, charts, pagination, search/category/sentiment filters and exports. The normal repository database was not the E2E database. |
| Admin login/protected APIs | **Verified** for rejected and accepted credentials, redirect, protected API 401, and protected admin pages. Security remains prototype-level. |
| Date filter, loading/error polish, every route at mobile widths | **Partially verified.** The backend date filter is covered by tests; the browser suite does not exercise every date/mobile/loading variation. |

FastAPI publishes its normal OpenAPI schema and `/docs`; the route implementations and API documentation were inspected. `/health` confirms the configured SVM artifact files are available. E2E then exercised actual prediction requests, which confirms the serving artifact loads for inference rather than relying on the health check alone.

## 4. Dataset and integrity findings

The main corpus is the Salminen et al. product-review corpus. The source CSV has 40,432 rows and columns `category`, `rating`, `label`, and `text_`; the latter is unstructured review prose. Stored labels are balanced at 20,216 CG and 20,216 OR, with no missing values or blank text, 12 exact duplicate rows after their first occurrence, 27 normalized-text duplicates after their first occurrence, and no normalized-text label conflicts.

The mapping is **CG = Computer Generated = 0** and **OR = Original Review = 1**. These are the source corpus classes. The UI's Likely Fake / Likely Genuine language is a product interpretation and does not establish malicious intent, factual truth, or universal authenticity.

Saved partitions are train 28,282, validation 6,061, and test 6,062. Label counts match `data/splits/validation_report.json`. A read-only audit found no duplicate-group-ID or normalized review-text overlap between any train/validation/test pair. The split builder uses seeded StratifiedGroupKFold after exact/normalized duplicate handling and near-duplicate grouping. No split was regenerated.

The repository records the OSF source as CC BY 4.0. The OSF record is linked in the project documentation, but its live page could not be loaded by the web tool during this audit; the paper itself identifies the article as CC BY 4.0. Retain attribution and check any underlying source-platform terms before redistribution. Source references: [OSF dataset record](https://osf.io/tyue9/) and [Salminen et al. paper](https://www.sciencedirect.com/science/article/pii/S0969698921003374).

### SHA-256 snapshots

| Artifact | Bytes | SHA-256 |
|---|---:|---|
| `data/raw/fake_reviews_dataset.csv` | 15,324,616 | `ea03422988824bc917b5f7217e3867e27b597c647d5261adfae73cd7a85e1e1a` |
| `data/splits/train.csv` | 10,964,108 | `4316dd5ddc2d4fda2f1c483a04e8260451c9172d3d5315c5defe9ea4a81cdba4` |
| `data/splits/validation.csv` | 2,383,590 | `14aef194cef8c61859457bdc5d895a0a3f186db3ef7518dc9e67bb89fc6cc177` |
| `data/splits/test.csv` | 2,323,848 | `d6c9b3f5c07363600734f036dc194315970ed797068be354ed02bf810ba38624` |
| `models/baselines/tfidf_vectorizer.joblib` | 3,960,100 | `cda80c587283a9d46bcf25f3edfe37686ec8cbd4e129d2ab1c79318bcd3e4d1e` |
| `models/baselines/tfidf_linear_svm_calibrated.joblib` | 2,402,135 | `bb2b6792b3ef3556945400ab9adbc5bb19dc92da8213bbe91c45c137895e04e1` |
| `models/baselines/tfidf_logistic_regression.joblib` | 800,879 | `304c61386056fbe43bef2f09e4bfac91305c71a133619656b4bb8f53fc0a8f58` |
| `models/baselines/random_forest_hashed_linguistic.joblib` | 135,747,410 | `3d51aee4d96b3adb2da67d7f114b586e99e56c7210b71189af838b1031b38105` |
| `models/fake_review_bert/model.safetensors` | 267,832,560 | `51f8b95eaff2e236793cb4e6b0671a43405a5f66e73c94b04e1a32ce84b53edd` |
| `reviews.db` | 20,480 | `e2ca75301e502a4fe424ab39f7ce82a862e7cb93997f5f04515f0788f51fb9b5` |

SQLite `PRAGMA integrity_check` returned `ok`; `review_logs` currently has zero rows. The final DistilBERT weights, tokenizer, and config are present and loadable. The ignored `models/results/checkpoint-500/` and `checkpoint-1000/` auxiliary files are 129–134 byte Git LFS pointer text files, not restorable checkpoints; they are not used by serving. The independent final model under `models/fake_review_bert/` is intact and successfully loaded.

## 5. ML implementation and saved results

`ml/preprocess.py` applies Unicode/whitespace normalization, `ml.features.make_tfidf()` builds train-fitted word/bigram TF-IDF, and inference reuses the saved vectorizer. Tests load and predict with Logistic Regression, calibrated Linear SVM, and Random Forest; tests and a separate direct run also load DistilBERT. `ml.embeddings.embed_texts()` performs attention-mask mean pooling of the local DistilBERT hidden states and is tested for a 768-dimensional output.

The current serving default is `tfidf_linear_svm_calibrated`. E2E health and live inference passed. Saved JSON metrics were cross-checked against documentation; no evaluation or model was regenerated during this audit.

| Classifier | Test accuracy | Test macro-F1 | Brier, CG | ECE, CG |
|---|---:|---:|---:|---:|
| TF-IDF + Logistic Regression | 0.9302 | 0.9302 | 0.0616 | 0.0899 |
| TF-IDF + calibrated Linear SVM | 0.9452 | 0.9452 | 0.0421 | 0.0284 |
| Hashed text + linguistic features + Random Forest | 0.8451 | 0.8451 | 0.1241 | 0.1193 |
| Restored DistilBERT | 0.5836 | 0.5027 | 0.2303 | 0.1051 |

For the SVM, the stored confusion matrix (true CG/OR rows, predicted CG/OR columns) is `[[2904, 125], [207, 2826]]`. DistilBERT's is `[[2992, 37], [2487, 546]]`; its OR recall is only 0.1800. It is functional as an alternate model, but materially underperforms the serving SVM on this partition.

Model selection uses a fixed 607-row group-disjoint validation fold; the remaining 5,454 validation rows calibrate baseline conformal uncertainty. The held-out test rows are not read by the selector or threshold calibration. The serving SVM's Suspicious interval is P(CG) 0.325475–0.674525, with observed validation coverage 0.9003 at nominal 90%. This is not a domain-shift guarantee. Suspicious is an uncertainty/abstention state, not a third training class.

**Calibration caveat:** Linear SVM uses `CalibratedClassifierCV`; DistilBERT applies a saved validation-fitted temperature. Logistic Regression uses its native `predict_proba`, and Random Forest uses native tree-vote probabilities; saved conformal thresholds do not themselves calibrate either probability distribution. Consequently, the documented risk/confidence semantics are strongest for the default SVM and calibrated DistilBERT. If Logistic Regression or Random Forest is selected for serving, its P(CG), risk, and confidence should not be described as calibrated without additional validation-only calibration.

Authenticity outputs, risk score, and confidence are separate from sentiment. Risk is `100 × P(CG)`; confidence is `100 × max(P(CG), P(OR))`. One live SVM call returned distinct scores and positive sentiment; it also returned a promotional-wording explanation. These scores remain model estimates, not proof.

VADER sentiment test accuracy is **0.7593**, macro-F1 **0.4206**, and Neutral F1 **0.0649** against rating-derived weak labels (1–2 Negative, 3 Neutral, 4–5 Positive). Ratings are evaluation labels only, not VADER inputs. The confusion matrix is `[[200,56,365],[83,27,437],[316,202,4376]]` in Negative/Neutral/Positive order. Neutral performance is weak and must be disclosed.

The [Ott Deceptive Opinion Spam Corpus](https://aclanthology.org/P11-1032/) remains unevaluated and absent locally. The original master prompt says it *may* be used as a separate supplementary set if source/terms permit, and the final acceptance checklist does not make it a core checkbox. Therefore it is an **optional research extension under the original acceptance criteria**, not a core feature blocker; it remains a useful pending cross-domain evaluation. Keep its truthful/deceptive labels separate from Salminen CG/OR unless a documented harmonization protocol is approved.

## 6. Test and runtime results

| Command / check | Actual result |
|---|---|
| `\.venv\Scripts\python.exe -m pytest tests --import-mode=importlib` from project root | **26 passed** in 49.77s. This command collected the active `tests/` directory. Previous documents claiming 52 passed do not describe the current active suite. |
| `\.venv\Scripts\python.exe -m pip check` | **Passed:** no broken requirements. |
| `npm test` from `frontend/` | **9 passed** across 4 files. React Router emitted two future-flag warning types. |
| `npx tsc --noEmit` from `frontend/` | **Passed**, exit 0. |
| `npm run lint` from `frontend/` | **Passed**, exit 0, 0 errors and 7 existing `react-refresh/only-export-components` warnings. |
| `npm run build` from `frontend/` | **Passed**, Vite production build completed. |
| `npm run test:e2e -- --output=test-results-audit-20261212` with Chromium path configured | **4 passed in 31.1s; explicit exit code 0.** Real React frontend and FastAPI child processes were started by the harness. Dynamic test ports were 59823 and 59824; runner logs showed both child processes stopped. No listeners remained on those ports after completion. |
| `npm ls --depth=0` | **Passed**, declared top-level packages are installed. |
| `npm audit --audit-level=high` | **Failed with exit 1:** 19 findings (14 moderate, 3 high, 2 critical). See Security below. No packages were changed. |
| `python -m pip_audit --version` | **Unavailable:** `pip_audit` is not installed. No Python packages were installed for this audit. |

E2E `.last-run.json` reports `passed`, with no failed tests. The audit run produced 12 PNG screenshots, four browser diagnostic JSON files, and an HTML report at `frontend/playwright-report-audit-20261212/index.html`; its separate artifacts are under `frontend/test-results-audit-20261212/`. There were no uncaught browser page errors and no non-aborted local app/API failures. Expected 401/422 responses for unauthorized access and invalid CSV appeared as console errors; navigation canceled a few unused Vite module requests. These are not failed workflows.

The E2E scenarios verified user-visible state and API connectivity, not every property of every result. In particular, explanation wording and date-range filtering are not separately asserted by the browser suite. The backend suite tests date filtering and the model/API tests cover data mapping and result fields.

## 7. Security and privacy audit

### Findings

1. **A test-only fixed password is committed in Git history.** Current working source reads runtime-generated E2E credentials, but `git grep` against `HEAD` finds a literal in the old `frontend/e2e/e2e-runtime.mjs`. `origin/main` points to the same commit as local `HEAD`, so that version is also present on the configured remote. This is not the environment-configured application admin password, and the E2E harness uses a temporary database, which limits impact. Still, treat it as exposed: do not reuse it; rotate it anywhere reused; consider removing the historical blob only with a reviewed history-rewrite plan. No history rewrite or push was performed.
2. **npm dependency audit is not clean.** `npm audit --audit-level=high` reports 19 total findings, including 3 high and 2 critical. The audit identified React Router 6.x and Zod 3.x high findings, plus critical `tinypool` findings reached through Vitest. It also reports moderate issues in Vite/esbuild, glob/minimatch, and PostCSS selector parsing. These are lockfile advisories; exploitability depends on reachable code paths and deployment context, which was not individually established here. npm reports that some fixes require breaking major upgrades; do not apply `npm audit fix --force` blindly. Review current advisories: [Tinypool RCE advisory](https://github.com/advisories/GHSA-5gmw-xhrv-c9v3), [React Router advisory](https://github.com/advisories/GHSA-wrjc-x8rr-h8h6), and [Zod advisory](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5).
3. **Admin authentication remains a demonstration prototype.** Passwords use PBKDF2-SHA256 with 600,000 iterations; bearer tokens are randomly generated, expire after eight hours, and are kept in memory. Protected history/admin APIs enforce the bearer token. The frontend stores it in `sessionStorage`, which remains accessible to same-origin script injection. There is one configured admin, no rate limiting/lockout, no role system, no persistent token revocation, and logout removes the browser copy but does not revoke an already copied server-side token. Do not expose the app publicly or use production credentials.
4. **Python CVE audit is incomplete.** `pip check` confirms dependency consistency only. `pip-audit` is absent and was not installed. The dependency list includes packages not referenced by the app source (for example Django and some scientific/monitoring packages); review whether they are needed before trimming dependencies.
5. **Review text is persisted.** History stores submitted review text and derived results. No retention/deletion policy or PII minimization process is evident. Use synthetic or appropriately authorized data for demonstrations.
6. **CSV handling has useful limits.** API input is capped at 10 MB, 5,000 rows, and 10,000 characters per review; file extension and required text column are checked. Frontend CSV exports prefix spreadsheet formula markers. No public-network abuse/rate-limit testing was performed.

### Readiness distinction

**Academic localhost demo:** feasible with temporary database/admin credentials and the documented limitations disclosed.<br>
**Production/public deployment:** **not ready** until high/critical dependency findings, historical test credential exposure, admin authentication/session controls, rate limiting, and privacy/retention requirements are addressed and retested.

## 8. GitHub and release state

- Repository has Git metadata. Branch: `main`; current local `HEAD`: `4439259d1ae5c11e61b9a8f95b06bf46d13cffff` (`Final ReviewRisk academic project release`). `git ls-remote --heads origin` returned the same SHA for `origin/main`.
- Current worktree has four modified E2E files: `frontend/e2e/e2e-runtime.mjs`, `frontend/e2e/reviewrisk.spec.ts`, `frontend/playwright-fixture.ts`, and `frontend/scripts/run-e2e.mjs`. They are not part of that commit and remain uncommitted.
- Three pre-existing untracked paths remain: `frontend/bun.lock`, `frontend/bun.lockb`, and empty `objects.txt`. No file was discarded or staged.
- `.env` is absent; `.env.example` uses blank admin fields; `.gitignore` excludes `.env` while retaining `.env.example`.
- `.gitattributes` configures LFS for CSV and model formats. `git lfs fsck --objects` returned `Git LFS fsck OK`; all nine tracked data/model paths list as locally materialized. A remote LFS dry-run listed `refs/heads/main` but did not force-download objects because the local cache already has them. Thus the current remote commit is verified, but actual remote availability of every LFS blob was **not independently established** in this audit.
- `reviews.db` is ignored/untracked and not part of the GitHub release. Its current local integrity/hash are recorded above.

## 9. Documentation accuracy

The documentation set covers architecture/abstract/problem/objectives/proposed system/conclusion, dataset and label meaning, methodology, metrics, API, Windows user manual, demo checklist, release inventory, and 30 viva answers. However, update these inconsistencies before final submission:

- `docs/FINAL_ACCEPTANCE_REPORT.md` and `docs/TESTING_REPORT.md` claim **52 backend tests**; current active command reports **26**.
- `docs/FINAL_ACCEPTANCE_REPORT.md` describes fixed ports 8011/8081; current runner allocates ports dynamically and checks child-process readiness.
- `docs/RELEASE_INVENTORY.md` points to `data/processed/`; actual split directory is `data/splits/`.
- `docs/FINAL_ACCEPTANCE_REPORT.md` and `docs/RELEASE_INVENTORY.md` say no Git metadata exists; `.git` is present and the remote was checked.
- `frontend/README.md` is a Lovable template with a placeholder project ID and generic instructions; root README is the accurate setup guide.
- Existing testing/acceptance documents do not include the current npm audit findings or committed test-password history finding.

The root README's Windows PowerShell commands match the current Python 3.12, FastAPI, Vite and temporary-database setup. The project was started through the E2E runner in this environment; a fresh clean-machine installation was not performed.

## 10. Open items and next steps

### Before academic hand-in

1. After approval, correct test counts, ports, `data/splits/`, Git status, and security findings in the acceptance/testing/release docs; remove or clearly mark the stale frontend template README.
2. Review the four modified E2E files, then commit them if accepted. Decide explicitly whether the three untracked files belong in the release; preserve them until that decision.
3. Keep the test-only password out of current source and do not reuse it. Decide whether to clean the historical commit via a separately approved history rewrite; coordinate collaborators first.
4. Update vulnerable npm dependencies in an isolated branch with compatible version changes (some required upgrades are major), then rerun unit tests, TypeScript, lint, production build, and E2E. Do not change model/test data while doing so.
5. Verify LFS assets from a clean clone or fresh cache in a separate staging location before relying on GitHub as the sole submission archive.
6. Use an explicit temporary `REVIEWRISK_DB_PATH` when running backend tests so module-import schema initialization cannot target the submission database.
7. Decide with the supervisor whether to perform the optional Ott external evaluation. If performed, document the separate domain, labels, licensing, and harmonization limitations without merging it into Salminen training.
8. Add focused tests for explanation text, date-range UI filtering, and numeric risk/confidence semantics for all selectable serving models. Calibration claims for LR/RF should be narrowed or supported by validation-only calibrators.

### Optional research and production work

- Improve Neutral sentiment only with suitable validation data; retain the current held-out result and do not tune on the test split.
- Consider a separately labeled, modern cross-domain AI-generated review corpus; do not reinterpret Salminen labels.
- Replace prototype admin security with a maintained identity/session system before public deployment; add rate limiting, revocation, secure cookie/session decisions, review retention controls, and dependency monitoring.

## 11. Final decision

ReviewRisk is **implemented and functionally demonstrated** for its core local academic workflows. The current SVM service and restored DistilBERT are usable; the dataset/split/model files checked locally are intact; tests and real Chromium E2E passed. The project is **not genuinely 100/100** because the current evidence reveals dependency vulnerabilities, a committed test-only password, a prototype security model, stale formal reports, uncommitted changes, and an unverified remote LFS download path. Neutral sentiment and DistilBERT results are weak but transparently documented. Ott remains an optional supplementary evaluation under the original master requirements, and its status must remain pending unless separately completed.

**Academic status:** conditionally ready for a supervised localhost demonstration, with the listed limitations disclosed and the test/documentation discrepancies corrected before final hand-in.<br>
**Production status:** not ready.<br>
**No fixes beyond this audit report were applied. Await the user's review before implementation or Git-history/dependency changes.**
