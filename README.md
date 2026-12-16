# ReviewRisk

ReviewRisk is a local web application for analyzing product-review text with an authenticity classifier and an independent sentiment analyzer. The React frontend calls a FastAPI backend; FastAPI stores analyses in SQLite.

The supervised authenticity target is the Salminen corpus label: **CG = Computer Generated (class 0)** and **OR = Original Review (class 1)**. These labels describe the dataset task. They are not universal proof of fraud, deception, or truthfulness.

## Implemented features

- Individual review analysis with CG/OR probabilities, a three-way display, risk score, model confidence, explanations, and sentiment.
- For the serving calibrated Linear SVM, signed term contributions are calculated from TF-IDF values and LinearSVC coefficients, averaged across calibration-fold estimators. They explain raw decision margins, separately from calibrated probabilities; heuristic indicators are labeled separately.
- CSV batch validation and analysis (10 MB, 5,000 rows, 10,000 characters per review), row-level results, and downloadable CSV reports.
- Validation-calibrated Linear SVM as the default serving classifier; Logistic Regression and Random Forest baselines; restored DistilBERT available as an alternate classifier.
- Independent VADER Positive / Negative / Neutral sentiment output.
- SQLite history, protected admin dashboard, aggregate charts, filtering, pagination, and CSV exports.
- Prototype admin protections include five login attempts per client address per minute, expiring process-local bearer tokens, and server-side logout revocation. These in-memory controls are not shared across multiple workers; do not treat this as production authentication.
- Dataset quality checks, duplicate-aware grouped splitting, saved evaluation reports, and backend/frontend automated tests.

**Suspicious** is an uncertainty-based abstention state derived from validation calibration. It is not a third training label. **Risk** is calibrated P(CG) × 100; **confidence** is max(P(CG), P(OR)) × 100. Sentiment is calculated independently and does not determine authenticity.

## Verified model and dataset results

The local Salminen CSV has 40,432 records, balanced labels (20,216 CG / 20,216 OR), columns `category`, `rating`, `label`, and `text_`, and no missing or blank review text. The source record and license metadata are documented in [`docs/dataset_details.md`](docs/dataset_details.md). The saved grouped split contains 28,282 training, 6,061 validation, and 6,062 test rows.

Held-out Salminen test metrics recorded in the repository:

| Model | Accuracy | Macro-F1 |
| --- | ---: | ---: |
| TF-IDF + Logistic Regression | 0.9302 | 0.9302 |
| TF-IDF + calibrated Linear SVM (serving default) | 0.9452 | 0.9452 |
| Hashed text + linguistic features + Random Forest | 0.8451 | 0.8451 |
| Restored DistilBERT | 0.5836 | 0.5027 |

VADER sentiment accuracy is 0.7593 and macro-F1 is 0.4206 against rating-derived weak labels. **Neutral F1 is 0.0649**; Neutral results are weak and ratings are only an imperfect sentiment proxy. The Ott deceptive-opinion corpus has not been externally evaluated and remains separate. See [`docs/model_evaluation.md`](docs/model_evaluation.md).

## Windows PowerShell setup

Use Python 3.12 and Node.js/npm. From the project root:

For a new Windows laptop, see the [second-laptop setup guide](docs/SECOND_LAPTOP_SETUP_GUIDE.md) and [Phase 5 portability audit](docs/PHASE5_PORTABILITY_AUDIT.md). Do not copy `.env.example` unchanged to `.env` for a demo: its database path points at `reviews.db`. The supported demo launcher sets a separate `.demo-runtime` database before backend initialization.

### Get the complete repository on a new laptop

Install [Git for Windows](https://gitforwindows.org/) and [Git LFS](https://git-lfs.com/) before cloning. The dataset, saved classical models/vectorizer, and DistilBERT weights are tracked with Git LFS. A normal Git clone without fetching LFS content can leave small pointer files where model/data files are expected. Do not use GitHub's source ZIP as the submission copy.

```powershell
git lfs install
git clone https://github.com/santhiya3027-dev/ReviewRisk-Fake-Review-Detection.git ReviewRisk
Set-Location .\ReviewRisk
git lfs pull
git lfs ls-files
```

For an already-cloned checkout, run `git lfs install` once and then `git lfs pull` from the repository root. Confirm the model/data files are full files before setup; for example, `models\fake_review_bert\model.safetensors` should be approximately 268 MB, not a short text pointer. The tracked saved files are required for local inference; training is not part of startup.

Do not copy the existing `.venv` from another computer. Create a new Python 3.12 environment and install dependencies as shown below. The current audit machine's existing `.venv` differs from several exact Python pins in `backend/requirements.txt`; a clean-machine install from those pins has not yet been verified. Check the audit addendum and run the regression commands after installation.

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
.\.venv\Scripts\python.exe -m pip install -r backend\requirements-dev.txt
cd frontend
npm ci
npx playwright install chromium
cd ..
```

### Start the supervised demo without using the repository database

The PowerShell launcher checks the existing environment and model files, runs a saved Linear SVM/TF-IDF inference, confirms the ports are free, creates a fresh SQLite database under the ignored `.demo-runtime` folder, prompts for a temporary admin password without echoing it, and starts single-worker FastAPI plus Vite on loopback.

```powershell
Set-Location 'C:\path\to\ReviewRisk' # replace with the folder where you cloned ReviewRisk
.\scripts\start-demo.ps1
```

Open `http://127.0.0.1:8080`. The health endpoint is `http://127.0.0.1:8000/health`; API docs are at `http://127.0.0.1:8000/docs`. Sign in as `demo-admin` with the password entered at startup. Stop the servers with:

```powershell
Set-Location 'C:\path\to\ReviewRisk' # replace with the folder where you cloned ReviewRisk
.\scripts\stop-demo.ps1
```

The launcher does not stop processes that it did not start. If a port is occupied, identify its listener and choose an unused port with `-BackendPort` and `-FrontendPort`; do not terminate an unrelated process. See [`docs/FINAL_COLLEGE_DEMO_RUNBOOK.md`](docs/FINAL_COLLEGE_DEMO_RUNBOOK.md) for full setup, recovery, and demo steps. The original `reviews.db` is untouched.

## Tests and release checks

From the project root:

```powershell
.\.venv\Scripts\python.exe -B -m pytest -p no:cacheprovider tests --import-mode=importlib
.\.venv\Scripts\python.exe -m pip check
```

From `frontend`:

```powershell
npm test
npx tsc --noEmit
npm run lint
npm run build
npm run test:e2e
```

The Playwright runner starts isolated FastAPI and Vite processes, uses a temporary SQLite database and generated admin credentials, then stops its child processes. The standard HTML report is written to `frontend/playwright-report/`; screenshots and diagnostics are in `frontend/test-results/`. The latest Phase 4 run used an isolated temporary config to disable video because ffmpeg is not installed; it saved screenshots and diagnostics under `.demo-runtime/phase4-e2e-94623b917f084cd391901f2f263f90b3/` without replacing the earlier HTML reports.

**Latest working-tree regression (16 December 2026):** 30 backend tests and 10 frontend tests passed; TypeScript, ESLint (0 errors, 7 warnings), production build, `pip check`, and local Git LFS integrity checks passed. The latest Playwright attempt exited 1 before browser scenarios could run because the configured Chromium headless-shell executable is unavailable (one launch failure; three scenarios did not run). The earlier Phase 4 real-Chrome run passed 4/4 with exit code 0, before the later landing and tablet-navigation refinements. The mobile drawer/chart and image fallbacks are documented from that earlier run. npm and Python security audits were not completed in this release pass. A clean Python 3.12 install from the pinned requirements has not been verified on a second computer. See the [testing report](docs/TESTING_REPORT.md) and [academic-release audit](docs/ACADEMIC_RELEASE_AUDIT_2026-12-14.md) for evidence and remaining limits.

## Reproducing ML experiments

The checked-in reports and model artifacts are the submission results. **Do not run data preparation or training commands on the submission copy**: they can regenerate the saved splits or model artifacts. Reproduce experiments only in a separate copy after backing up the source CSV, split files, and models. Commands and methodology are documented in [`docs/methodology.md`](docs/methodology.md).

## Known limitations and interpretation

- Model performance is measured on a held-out partition of the same Salminen corpus. It does not establish performance on other products, domains, languages, or future generated text.
- DistilBERT is restored but underperformed the Linear SVM on the recorded test split; it is not the serving default.
- Neutral sentiment F1 is 0.0649. Do not present sentiment as reliable ground truth.
- No Ott external evaluation has been completed. Its hotel truthful/deceptive labels must not be merged into Salminen CG/OR without a documented harmonization protocol.
- Admin authentication is a single-admin supervised-demo prototype: PBKDF2-SHA256 password hashes, five failed attempts per client address per 60-second window, eight-hour process-local bearer tokens, server-side logout revocation, and browser `sessionStorage`. Rate limits and revocations are not shared across multiple workers; there is no role system or production identity provider. Do not use production credentials or expose the service publicly.
- Vite 5.4.21 has a known critical dev-server advisory. The development server now defaults to loopback; keep it local and do not override the host to a network interface until a patched compatible release is installed and tested. The complete dependency audit is blocked by registry/network access, as described above.
- Runtime Google Fonts requests were removed in favor of system font fallbacks. Demo shop photos still request remote Unsplash images; Phase 4 observed DNS failures for all six, and the page rendered its local icon/text fallback in every product card. This can add browser-console resource errors when offline, but does not block the shop or review analysis.

## Documentation

- [Final acceptance report](docs/FINAL_ACCEPTANCE_REPORT.md)
- [Final college presentation readiness report](docs/FINAL_COLLEGE_PRESENTATION_READINESS_REPORT.md)
- [Final college demo runbook](docs/FINAL_COLLEGE_DEMO_RUNBOOK.md)
- [Second-laptop Windows setup guide](docs/SECOND_LAPTOP_SETUP_GUIDE.md)
- [Phase 5 portability and release audit](docs/PHASE5_PORTABILITY_AUDIT.md)
- [Complete automated and browser test report](docs/TESTING_REPORT.md)
- [Windows user manual](docs/user_manual.md)
- [Project demonstration checklist](docs/DEMO_CHECKLIST.md)
- [Release inventory and backup checklist](docs/RELEASE_INVENTORY.md)
- [Academic-release and dependency audit](docs/ACADEMIC_RELEASE_AUDIT_2026-12-14.md)
- [Architecture](docs/architecture.md)
- [Dataset and licensing notes](docs/dataset_details.md)
- [Methodology](docs/methodology.md)
- [Model evaluation](docs/model_evaluation.md)
- [API reference](docs/api_documentation.md)
- [Presentation and 30 viva questions](docs/presentation_viva.md)
