# ReviewRisk Final Acceptance Report

**Assessment date:** 12 December 2026  
**Completion estimate:** **93%** of the supervised-demo and academic project scope. The browser suite now exits cleanly; remaining work is the separate Ott evaluation, weak Neutral sentiment results, and production-grade admin security.  
**Decision:** Ready for a supervised academic demonstration with the limitations below disclosed. The four Chromium E2E scenarios passed and the test command exited with code 0. This is not production readiness.

## Browser E2E

The repository had `@playwright/test` 1.58.2 installed, but its configuration imported `lovable-agent-playwright-config`, a package absent from the manifest and lockfile. That reference was an environment-specific template dependency. The config uses standard `@playwright/test`; Chromium 145.0.7632.6 is installed.

The latest full Chromium run passed all four Playwright scenarios in **47.1 seconds**:

| Scenario | Browser checks exercised |
| --- | --- |
| Landing and public navigation | Landing page/title, Detect navigation, Demo Shop, mobile navigation and viewport layout |
| Individual analysis | Empty-input message; Likely Genuine, Suspicious and Likely Fake SVM outputs; Positive, Negative and Neutral sentiment outputs; risk/confidence presentation and CG/OR explanation |
| CSV batch | Synthetic 52-row CSV upload and results, sentiment counts, downloadable row-level report, missing text column and blank text validation |
| Admin and history | Unauthenticated API returns 401, protected route redirects, invalid then valid login, dashboard aggregates/charts, mobile admin layout, history 50-row page plus 8 older rows, search/category/sentiment filters, and CSV export |

### Runner shutdown root cause and fix

Playwright's `webServer` plugin starts commands through a Windows shell. During teardown, it invokes `taskkill /T /F` for the shell process and waits for the shell's `close` event. Debug output consistently stopped at `Terminating the WebServer`; the tests and browser fixtures had completed, but the managed shell cleanup did not finish in this environment. The hang was in server-process teardown, not an unfinished browser assertion.

The `test:e2e` script now runs `scripts/run-e2e.mjs`. It starts the virtualenv Python process and Vite's Node CLI directly, waits for both health URLs, launches Playwright, and in a `finally` block sends termination signals to the exact child processes and awaits their exit. This avoids Playwright's Windows shell-tree teardown path. The final command completed with **exit code 0**; the harness reported both Vite and FastAPI stopped. No listeners remained on ports 8011 or 8081.

The HTML report is saved at `frontend/playwright-report/index.html`; screenshots, per-test diagnostics, and Playwright's `.last-run.json` are saved under `frontend/test-results/`. `.last-run.json` reports `status: passed` and an empty `failedTests` list.

The captured browser diagnostics contain **no uncaught page exceptions** and no failed ReviewRisk API calls during tested flows. They record expected 401/422 responses, route-navigation `ERR_ABORTED` requests, and DNS failures for Google Fonts and Unsplash demo product images in this network-restricted environment. These external-resource failures affect typography/product imagery here; the app itself and synthetic API flows rendered. Detailed per-scenario diagnostics are saved alongside screenshots in `frontend/test-results/`.

The mobile screenshots exposed a confirmed admin layout defect: a fixed 256px sidebar left the dashboard clipped at 390px. The admin layout now stacks the sidebar above the content on small screens, and the dashboard action header stacks below the title. The rerun screenshot showed the full-width layout and test assertions checked the content width. Browser screenshot capture was changed to viewport-sized captures to avoid oversized full-page images.

Evidence files (generated, local, ignored test artifacts):

- Landing/mobile/demo shop: `frontend/test-results/reviewrisk-landing-public--020c8-esponsive-mobile-navigation/`
- Authenticity outputs: `frontend/test-results/reviewrisk-individual-revi-8f632--and-three-sentiment-labels/`
- CSV results and validation: `frontend/test-results/reviewrisk-CSV-batch-uploa-5148d-nload-and-validation-errors/`
- Dashboard, mobile view, history, and exports: `frontend/test-results/reviewrisk-admin-authentic-62840-lters-pagination-and-export/`

## Automated release checks

| Check | Command | Result |
| --- | --- | --- |
| Backend suite | `.\.venv\Scripts\python.exe -m pytest -q --import-mode=importlib` from project root | **52 passed** in 156.54s (backend suite ran alongside frontend checks). `--import-mode=importlib` avoids collection-name collisions with preserved backup test files. |
| Python dependency consistency | `.\.venv\Scripts\python.exe -m pip check` from project root | **No broken requirements found.** |
| Frontend component tests | `npm test` from `frontend` | **9 passed**, 4 files. |
| TypeScript | `npx tsc --noEmit` from `frontend` | Passed. |
| ESLint | `npm run lint` from `frontend` | Passed with 0 errors and 7 existing Fast Refresh warnings in UI components. |
| Production build | `npm run build` from `frontend` | Passed; Vite built production assets. |
| Browser E2E | `$env:PLAYWRIGHT_BROWSERS_PATH='C:\Users\Surya\AppData\Local\ms-playwright'; npm run test:e2e` from `frontend` | **4 passed (47.1s), exit code 0**; HTML report and screenshots saved. |

The final backend/frontend check commands passed after the responsive admin layout changes. No serving model, dataset, split, or repository `reviews.db` was changed. E2E review records were synthetic and used a temporary test database.

## Models, datasets, and academic interpretation

The main dataset remains the Salminen et al. product review corpus from [OSF](https://osf.io/tyue9/), documented with its source and CC BY 4.0 metadata in [`dataset_details.md`](dataset_details.md). Labels are **CG = Computer Generated (class 0)** and **OR = Original Review (class 1)**. These corpus classes are not universal proof of fraud or authenticity. The deterministic duplicate-aware split remains 28,282 train / 6,061 validation / 6,062 test; no split was modified for this work.

Held-out test metrics recorded by the project are:

| Model | Accuracy | Macro-F1 | Brier (CG) | ECE |
| --- | ---: | ---: | ---: | ---: |
| TF-IDF + Logistic Regression | 0.9302 | 0.9302 | 0.0616 | 0.0899 |
| TF-IDF + calibrated Linear SVM (serving model) | 0.9452 | 0.9452 | 0.0421 | 0.0284 |
| Random Forest baseline | 0.8451 | 0.8451 | 0.1241 | 0.1193 |
| Restored DistilBERT | 0.5836 | 0.5027 | 0.2303 | 0.1051 |

These results apply only to this held-out Salminen partition. For the SVM, the validation-calibrated Suspicious interval is P(CG) 0.325475–0.674525; it represents uncertainty, not a third ground-truth class.

VADER sentiment test accuracy is 0.7593 and macro-F1 is 0.4206 against rating-derived weak labels. **Neutral F1 is 0.0649**, so Neutral performance is weak and should not be presented as validated ground truth. The [Ott deceptive opinion spam corpus](https://aclanthology.org/P11-1032/) remains a separate supplementary evaluation; no local Ott dataset or evaluation result is available. Do not combine its truthful/deceptive labels with Salminen CG/OR without a written harmonization protocol.

Full methods, confusion matrices, class metrics, and calibration details are in [`model_evaluation.md`](model_evaluation.md). Metrics above are copied from the recorded project report; they were not regenerated or tuned during browser testing.

## Security and stability notes

- Admin authentication is a single-admin prototype. Passwords are PBKDF2-SHA256 hashed; bearer tokens expire after eight hours. There is no rate limiting, multi-user/role system, persistent revocation, or production identity provider. The browser stores the bearer token in `sessionStorage`; XSS could expose it. Use only temporary credentials for the demo.
- `.env` is ignored and `.env.example` contains placeholders. No `.env` file was present during prior inspection. This folder has no Git metadata, so tracked-secret status cannot be verified.
- CSV validation and expected invalid-input messages were exercised in the browser. The application enforces the documented upload limits (10 MB / 5,000 rows). No production security certification was performed.
- Remote font and demo image URLs require network access. They failed DNS resolution in this environment; screenshots use fallback font rendering and missing demo imagery.

## Remaining issues and readiness

1. Ott external evaluation is pending.
2. Neutral sentiment remains weak (F1 0.0649).
3. Admin authentication remains a prototype and is not production-ready.
4. External Google Fonts/Unsplash requests were unavailable under the current DNS/network restrictions.

**Supervised academic demonstration:** ready using synthetic example reviews, a temporary database, and temporary admin credentials. The core journeys passed in Chromium; the runner exited 0 and produced the report/screenshots. Disclose the ML, external-evaluation, and admin-auth limitations above. Do not describe this as 100% complete or production ready.

## Startup instructions

From the project root, start FastAPI in PowerShell terminal 1 with an isolated demo database and test-only admin credential:

```powershell
$env:REVIEWRISK_DB_PATH = Join-Path $env:TEMP ("reviewrisk-demo-" + (Get-Date -Format "yyyyMMdd-HHmmss") + ".sqlite")
$env:REVIEWRISK_CLASSIFIER = "tfidf_linear_svm_calibrated"
$env:REVIEWRISK_CORS_ORIGINS = "http://localhost:8080,http://127.0.0.1:8080"
$env:REVIEWRISK_ADMIN_USERNAME = "demo-admin"
$hash = .\.venv\Scripts\python.exe -m backend.hash_admin_password
$env:REVIEWRISK_ADMIN_PASSWORD_HASH = $hash.Trim()
.\.venv\Scripts\python.exe -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

In terminal 2:

```powershell
cd F:\downloads\fake-review-detection-system-main\fake-review-detection-system-main\frontend
$env:VITE_API_BASE_URL = "http://127.0.0.1:8000"
npm run dev -- --host 127.0.0.1 --port 8080
```

Open `http://localhost:8080`; verify API health at `http://127.0.0.1:8000/health`. For E2E on this machine, from `frontend` run `$env:PLAYWRIGHT_BROWSERS_PATH = "C:\Users\Surya\AppData\Local\ms-playwright"` then `npm run test:e2e -- --reporter=list`. The E2E config uses its own ports (8011/8081) and a temporary SQLite database; it does not use `reviews.db`.

