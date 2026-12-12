# ReviewRisk Final Testing Report

**Verification date:** 12 December 2026  
**Scope:** Existing application and saved model artifacts; no model training, split regeneration, original database reset, or feature rewrite was performed for this report.

## Automated checks

| Area | Command | Result |
| --- | --- | --- |
| Backend | From project root: .\.venv\Scripts\python.exe -m pytest -q --import-mode=importlib | 52 passed in 156.54 seconds. |
| Python dependencies | From project root: .\.venv\Scripts\python.exe -m pip check | No broken requirements found. |
| Frontend unit/component tests | From frontend: npm test | 9 passed across 4 test files. |
| TypeScript | From frontend: npx tsc --noEmit | Passed. |
| ESLint | From frontend: npm run lint | Passed, 0 errors and 7 existing react-refresh/only-export-components warnings. |
| Production build | From frontend: npm run build | Passed; Vite generated production assets. |
| Browser E2E | From frontend, set PLAYWRIGHT_BROWSERS_PATH to the installed Chromium cache and run npm run test:e2e | 4 passed in 47.1 seconds; process exit code 0. |

The backend command uses importlib mode because preserved backup folders contain test modules with the same basenames as the active tests. This avoids pytest importing the backup copies during collection. It does not skip the active test files.

## Browser evidence

Playwright ran the real React frontend and FastAPI backend in Chromium. The E2E harness uses a temporary SQLite path and test-only admin credentials. It starts Python and Vite as direct child processes, waits for readiness, runs Playwright, and stops both processes in its cleanup block.

| Scenario | Verified browser behavior |
| --- | --- |
| Landing/public | Landing title and content, navigation to Detect, Demo Shop rendering, mobile navigation and viewport sizing. |
| Individual review | Empty-review message; the expected Likely Genuine, Suspicious, and Likely Fake outputs for the three checked synthetic SVM inputs; Positive, Negative, and Neutral sentiment cases; separate risk/confidence and CG/OR interpretation. |
| CSV batch | 52 synthetic records processed; aggregate and sentiment counts shown; detailed CSV downloaded and checked; missing text-column and blank-review errors displayed. |
| Admin/history | Unauthenticated protected request returns 401; protected page redirects; invalid then valid login; dashboard aggregate/chart display; mobile admin layout; history pagination from 50 to 58 rows; search, category and sentiment filters; history CSV export. |

After the run, Playwright's frontend/test-results/.last-run.json reported passed with no failed tests. The HTML report is frontend/playwright-report/index.html. Twelve PNG screenshots and four per-test browser-diagnostics.json files were present under frontend/test-results/.

The captured diagnostics had no uncaught JavaScript page exceptions and no failed ReviewRisk API requests. Expected 401 unauthorized and 422 invalid-CSV responses appear in the browser console. Route changes can abort unused Vite module requests. DNS resolution for Google Fonts and Unsplash sample-shop images failed in this network-restricted environment; those external resources are not required for the local API/model workflows.

## Stored ML results checked against JSON

The values below were checked against models/baselines/comparison_report.json, models/results/distilbert_evaluation.json, models/results/sentiment_evaluation.json, and models/results/validation_model_selection.json. The test run did not retrain or retune models.

### Authenticity

All models use the same saved Salminen test partition: 6,062 rows, with 3,029 CG and 3,033 OR. Mapping is CG=0 and OR=1.

| Model | Accuracy | Balanced accuracy | Macro-F1 | Brier for CG | ECE, 10 bins |
| --- | ---: | ---: | ---: | ---: | ---: |
| TF-IDF + Logistic Regression | 0.9302 | 0.9302 | 0.9302 | 0.0616 | 0.0899 |
| TF-IDF + calibrated Linear SVM (serving default) | 0.9452 | 0.9452 | 0.9452 | 0.0421 | 0.0284 |
| 128 hashed word/bigram + 9 linguistic features + Random Forest | 0.8451 | 0.8451 | 0.8451 | 0.1241 | 0.1193 |
| Restored DistilBERT, temperature calibrated on validation | 0.5836 | 0.5839 | 0.5027 | 0.2303 | 0.1051 |

The baseline confusion matrix for Linear SVM has true CG/OR as rows and predicted CG/OR as columns: [[2904, 125], [207, 2826]]. The SVM was selected on a fixed 607-row validation fold. Other validation groups calibrate uncertainty thresholds; the held-out test split is not used for model selection or calibration. Its saved Suspicious interval is P(CG) 0.325475–0.674525 and calibration coverage was 0.9003.

The restored DistilBERT checkpoint was evaluated but not retrained. Its held-out macro-F1 is 0.5027 and OR recall is 0.1800 at the binary threshold; it is not the configured serving model.

### Sentiment

VADER reads text only. Evaluation compares it with weak labels derived from Salminen ratings (1–2 Negative, 3 Neutral, 4–5 Positive); ratings are not model input. On 6,062 test rows, accuracy is 0.7593 and macro-F1 is 0.4206. **Neutral F1 is 0.0649** (precision 0.0947, recall 0.0494, support 547). This class is weak; do not describe sentiment outputs as ground truth.

## Dataset integrity check

The raw CSV was read-only checked against the recorded source hash: 15,324,616 bytes; SHA-256 ea03422988824bc917b5f7217e3867e27b597c647d5261adfae73cd7a85e1e1a. It contains 40,432 records with columns category, rating, label, and text_. Counts are CG 20,216 and OR 20,216; there are no null values or blank text rows. The split files remain train 28,282 / validation 6,061 / test 6,062. The verified model file remains 267,832,560 bytes with SHA-256 51f8b95eaff2e236793cb4e6b0671a43405a5f66e73c94b04e1a32ce84b53edd.

Dataset source and OSF CC BY 4.0 metadata are documented in dataset_details.md. Attribution and applicable underlying source-platform terms remain relevant.

## Security and quality limitations

- Admin access is a single environment-configured prototype. Password hashes use PBKDF2-SHA256 and bearer tokens expire after eight hours, but there is no login rate limiting, roles/multiple users, persistent revocation, or production identity provider.
- The frontend holds the bearer token in sessionStorage; same-origin script injection could expose it. Use temporary credentials and do not expose the demo service publicly.
- No Git metadata exists in this project folder, so current tracked-file status and a Git-based secret-history scan cannot be reported. The ignored .env file was not present during prior inspection; .env.example contains blank placeholders.
- The Ott external evaluation remains pending. Do not merge its truthful/deceptive labels with Salminen CG/OR labels without a written harmonization method.
- The VADER Neutral result is weak, the DistilBERT test result is materially below the SVM, and external fonts/images may fail without network access.

## Data preservation

This verification used the saved models and split files read-only. E2E records used a fresh SQLite database under the OS temporary directory. The original repository reviews.db, datasets, splits, trained model artifacts, and prior backups were not reset or replaced.
