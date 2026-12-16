# ReviewRisk Deployment Audit

**Audit date:** 15 December 2026
**Scope:** Phase 1 read-only inspection of the existing checkout at `F:\downloads\fake-review-detection-system-main\fake-review-detection-system-main`.
**Result:** Local model artifacts and current-environment inference are available. Remote backend deployment and Google AI Studio integration are **not verified or deployment-ready**. No deployment, cloud resource, credential, or paid service was created.

This report records source evidence and separates observed behavior from risks and items that still need verification. Platform selection and implementation are deferred to later phases and require your review.

## 1. Repository and preservation status

- Current branch: `main`.
- Local `HEAD`: `311f545b0832f50bfb4bb408681ca1f49920e1a1`.
- Local `origin/main` tracking ref: the same commit. This is local Git metadata; no live fetch was performed in this audit, so it does not independently prove the current GitHub ref.
- `git status -sb` was clean before this report was created. No source, model, dataset, split, or database file was edited during inspection.
- Remote `origin` is configured as `https://github.com/santhiya3027-dev/ReviewRisk-Fake-Review-Detection.git`.
- `git lfs ls-files` lists the raw corpus, three split files, four baseline/vectorizer artifacts, and DistilBERT weights. `git lfs fsck` completed with `Git LFS fsck OK`.
- The local `model.safetensors` is 267,832,560 bytes with SHA-256 `51f8b95eaff2e236793cb4e6b0671a43405a5f66e73c94b04e1a32ce84b53edd`; it is not an LFS pointer. The corpus CSV is 15,324,616 bytes with SHA-256 `ea03422988824bc917b5f7217e3867e27b597c647d5261adfae73cd7a85e1e1a`.
- The original `reviews.db` was opened read-only: SQLite integrity check returned `ok`, `review_logs` contains zero rows, and its observed SHA-256 is `e2ca75301e502a4fe424ab39f7ce82a862e7cb93997f5f04515f0788f51fb9b5`.

## 2. Verified implementation facts

### Application and API

The existing architecture is React + TypeScript + Vite in `frontend/`, FastAPI in `backend/`, model code in `ml/`, and SQLite persistence in `backend/database.py`. The frontend API client is `frontend/src/lib/api.ts`; no Node.js backend or Gemini prediction path was found in the reviewed implementation.

| Route | Source behavior | Authorization |
|---|---|---|
| `GET /` | Returns API-running message and `{CG: 0, OR: 1}` mapping. | Public |
| `GET /health` | Reports selected classifier and artifact-presence flags. | Public |
| `POST /admin/login` | Accepts username/password JSON; returns bearer token and expiry duration when configured credentials pass. | Public |
| `POST /admin/logout` | Revokes the caller's in-memory bearer token. | Bearer token required |
| `POST /detect-review` | Accepts JSON `{review, category}`; a legacy query-string form is retained. Persists each successful result. | Public |
| `POST /analyze-csv` | Accepts multipart `file`, CSV `text` or `text_` column, optional category; returns row and aggregate results and persists the batch. | Public |
| `GET /review-logs` | Paginated history with search/date/label/category/authenticity/sentiment filters. | Bearer token required |
| `GET /batch-history` | Paginated batch aggregates. | Bearer token required |
| `GET /analytics/summary` | Aggregates stored review history and daily/risk distributions. | Bearer token required |
| `GET /model-comparison` | Reads saved comparison JSON; it does not run model inference. | Bearer token required |
| `GET /fake-review-categories` | Counts persisted records by category. | Bearer token required |

The frontend functions call matching paths and use the matching request shapes: JSON for login/review detection, multipart form data for CSV, bearer authorization from `sessionStorage` for admin calls, and query parameters for history filters. No live remote-browser request was tested.

### Machine learning and artifacts

- The default classifier is `tfidf_linear_svm_calibrated`; `ml/predict.py` resolves model paths relative to the project root. The SVM and vectorizer artifacts are 2,402,135 and 3,960,100 bytes respectively.
- A one-review local SVM inference succeeded in the existing environment. The result had a valid class probability sum and model fingerprint. This is a smoke check, not a model-quality measurement.
- A one-review local DistilBERT inference also succeeded. It loaded the local safetensors weights and tokenizer with `local_files_only=True`; probabilities summed to 1. The config records DistilBERT architecture and Transformers 5.3.0. The installed environment has PyTorch 2.10.0 and Transformers 5.3.0.
- The dependency manifest pins Transformers 5.10.4, so loading under that pinned version has **not** been verified. Current successful loading proves compatibility only for the installed environment.
- Model labels remain CG = 0 (Computer Generated), OR = 1 (Original Review). They are corpus classes, not universal proof of fraud or authenticity. `Suspicious` is uncertainty-derived, not a third source label.
- The default serving path is the calibrated SVM; DistilBERT is an optional alternate. Saved evaluation results and their limitations remain documented in `docs/model_evaluation.md` and `docs/TESTING_REPORT.md`.

### Python environment and dependencies

The existing virtual environment uses Python 3.12.13. `backend/requirements.txt` is a flat file containing 82 exact package pins, including API/runtime packages, optional transformer inference, and training/evaluation dependencies. `backend/requirements-dev.txt` includes the full base file and pytest 9.2.0; there is no separate minimal production requirements file. The current environment's `pip check` reported `No broken requirements found`.

All 82 pinned distributions were installed, but eight installed versions differ from the current pins:

| Package | Pin in `backend/requirements.txt` | Installed in `.venv` |
|---|---:|---:|
| anyio | 4.14.2 | 4.12.1 |
| certifi | 2026.10.19 | 2026.2.25 |
| idna | 3.15 | 3.11 |
| python-multipart | 0.0.31 | 0.0.22 |
| requests | 2.33.0 | 2.32.5 |
| starlette | 1.3.1 | 0.52.1 |
| transformers | 5.10.4 | 5.3.0 |
| urllib3 | 2.8.0 | 2.6.3 |

The installed FastAPI is 0.135.1; its installed package metadata requires Starlette >=0.46.0, which the installed 0.52.1 satisfies. That does not validate a clean install of every pinned version. No package resolution/install was performed during this audit. The saved joblib model loads successfully with the installed scikit-learn 1.8.0; artifact compatibility with other versions is not certified.

### Environment variables and secrets

The project has a root `.env.example`; `.env`, `backend/.env`, and frontend-specific `.env` files were absent. No `REVIEWRISK_*` or `VITE_*` process variables were set during inspection. The actual hash/password values were not read from any secret store.

`backend/database.py` loads the root `.env` before `backend/main.py` reads CORS configuration. `frontend/vite.config.ts` uses the repository root as Vite's `envDir`; Vite exposes only `VITE_`-prefixed variables to browser code.

| Variable | Actual behavior / requirement |
|---|---|
| `REVIEWRISK_ADMIN_USERNAME` | Optional for API startup; required for admin login to succeed. Missing credentials produce HTTP 503 at login. |
| `REVIEWRISK_ADMIN_PASSWORD_HASH` | Optional for API startup; required for admin login. The helper prompts invisibly and prints a PBKDF2 hash. Configure the hash in the host's secret settings, not the frontend. |
| `REVIEWRISK_CLASSIFIER` | Optional; defaults to `tfidf_linear_svm_calibrated`. Supported paths include the SVM, Logistic Regression, Random Forest, and `distilbert`. |
| `REVIEWRISK_CORS_ORIGINS` | Optional; defaults to local Vite origins only. Comma-separated exact origins are parsed by the backend. The supplied AI Studio preview origin is not in the default list. |
| `REVIEWRISK_DB_PATH` | Optional SQLite file path; defaults to `reviews.db` under the project root when relative. |
| `REVIEWRISK_DATABASE_URL` | Optional engine URL that overrides the SQLite URL constructed from `REVIEWRISK_DB_PATH`. A non-SQLite deployment is not verified and has a connection-configuration blocker described below. |
| `VITE_API_BASE_URL` | Optional build-time frontend API base URL; defaults to `http://127.0.0.1:8000`. A remote HTTPS backend URL must be set when building/serving the AI Studio frontend. |

The root `.env.example` does not list `REVIEWRISK_DATABASE_URL`. It has blank admin placeholders and local CORS/API values, not real credentials. No value for a deployed backend URL exists in this checkout.

### Authentication and CORS

- Password hashing is PBKDF2-HMAC-SHA256 with a random 16-byte salt and 600,000 default iterations; verification uses constant-time digest comparison and bounds accepted iterations.
- Login issues a `secrets.token_urlsafe(32)` bearer token with an eight-hour expiry. Logout removes it from the server's token dictionary.
- Five failed attempts per `request.client.host` in a rolling 60-second window return HTTP 429 and `Retry-After`. Successful login clears that host's attempt history.
- Tokens and login-attempt records use process-local dictionaries protected by locks. A single backend process/worker is required for consistent authorization/rate limiting. Restart invalidates tokens; multiple replicas do not share them.
- The frontend holds the token in browser `sessionStorage`; same-origin script injection could read it. The admin system remains a supervised-demo prototype.
- CORS uses an explicit configured origin list, allows GET/POST and Content-Type/Authorization headers, and sets `allow_credentials=True`. The supplied preview origin `https://ais-dev-ubzq226clj7u27qrt3cjx7-994164959613.asia-northeast1.run.app` is not accepted by the default local-only configuration; it must be added through `REVIEWRISK_CORS_ORIGINS` for a remote browser.
- Rate limiting and inference endpoints are not protected by a shared gateway in the current code. The login limit derives client identity from `request.client.host`; behavior behind a reverse proxy has not been verified.

### Upload limits and request behavior

- Individual review text: 1–10,000 characters; category: 1–100 characters.
- CSV: `.csv` filename, read limit 10 MiB, max 5,000 data rows, and max 10,000 characters per review. Requires `text` or `text_`; blank rows and malformed/unsupported encodings return validation errors.
- The upload is read into memory up to the byte cap and parsed as a pandas DataFrame. Batch inference and database writes occur in a loop inside an async endpoint; the work is synchronous and can occupy the event loop during large batches. Public review/CSV endpoints have no authentication or per-client rate limit.

## 3. Database behavior and persistence

`backend/database.py` creates the SQLAlchemy engine and calls `initialize_database()` at module import. It creates the `review_logs` table and performs additive SQLite column/index migrations without dropping rows. API routes open a session, commit/rollback, and close it in `finally` blocks. SQLite uses `check_same_thread=False`; the URL and path are selected from environment configuration.

**Verified:** the checked-in working copy's `reviews.db` is readable, passes SQLite integrity, and has zero `review_logs` rows. It was not modified. The current default file path would persist across application restarts only while the same underlying filesystem and path are retained.

**Potential deployment blockers:**

1. Typical container writable layers are ephemeral. If the host restarts/replaces an instance, the default database file can be lost unless an appropriate persistent volume is mounted and `REVIEWRISK_DB_PATH` points to it.
2. SQLite write contention, locking behavior, backup/restore, and concurrent multi-instance access have not been load-tested. A shared network filesystem is not automatically safe for SQLite locking.
3. Although `REVIEWRISK_DATABASE_URL` accepts arbitrary URLs, `create_engine` always receives SQLite-specific `connect_args={"check_same_thread": False}`. The requirements do not include a PostgreSQL driver, and only SQLite migration behavior is implemented. Do not assume PostgreSQL works without a reviewed change and integration tests.
4. There is no end-to-end test that writes to a file-backed database, restarts the application, then verifies the record survives. Current API tests use an in-memory SQLite engine in their fixture.
5. The API module imports the database module at import time. `tests/test_api.py` imports `backend.main` before its fixture swaps `SessionLocal` to an in-memory engine, so the import can initialize/migrate the default project database. To preserve the original database, future backend test runs should set a temporary `REVIEWRISK_DATABASE_URL`/`REVIEWRISK_DB_PATH` before Python imports the app, or isolate that initialization first.

## 4. Frontend integration status

`frontend/src/lib/api.ts` uses `import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000"`. That is a local fallback, not a deployed API address. Vite substitutes this value at build time; changing the host's environment after a static build will not automatically change the compiled API URL. The code does not enforce HTTPS or validate that a remote origin is configured.

Admin login sends credentials directly to `/admin/login`; it stores the returned bearer token in `sessionStorage`. Logout calls `/admin/logout` and clears browser state in a `finally` block. Review submission, CSV analysis, history, batch history, analytics, model comparison, and fake-review category functions map to the backend routes listed above. The Demo Shop invokes the same individual-analysis API; its sample product photos are remote Unsplash URLs and may be unavailable offline.

**Not verified:** no FastAPI service is deployed, no HTTPS backend URL is configured, and no request from the supplied Google AI Studio preview was made. The preview cannot be considered integrated until the backend is reachable over HTTPS, its exact preview origin is allowed by CORS, and real browser requests (including login and protected endpoints) pass.

## 5. Startup, hosting, and security constraints

- `scripts/start-demo.ps1` is a Windows local-demo launcher. It assumes `.venv`, local Node/npm dependencies, a writable `.demo-runtime`, prompts interactively for an admin password, checks the SVM with an inference, and starts one Uvicorn worker plus Vite on loopback. It is not a cloud start command.
- `scripts/stop-demo.ps1` validates recorded PID, executable path, and process start time before stopping its two demo processes. These scripts do not provision cloud infrastructure.
- No Dockerfile, container build config, Cloud Run/Render/Railway service manifest, deployment start command, health/readiness probe config, or backend-specific `.env.example` was found. There is no deployment guide in the current docs directory before this report.
- `/health` always returns `status: "ok"`; it reports whether expected artifact files look present, but does not load the classifier or check database connectivity. A platform could see healthy status while inference or database access fails.
- The SVM is lazily loaded on its first prediction. DistilBERT loading is also lazy and adds a 267.8 MB checkpoint plus PyTorch/Transformers runtime. The current one-review inference succeeded, but container image size, peak memory, cold-start time, throughput, and hosted request timeout have not been measured.
- The Python manifest installs the broad training/evaluation stack alongside serving dependencies. This may increase container build time and image size. A production dependency subset has not been prepared or validated.
- The data and model files use Git LFS. A deployment build must fetch actual LFS content; a Git LFS pointer is not a usable model or dataset. Local `git lfs fsck` passed, but a fresh remote LFS clone/build was not tested in this phase.
- SQLite and process-local authentication constrain horizontal scaling. A stateless/scaled multi-instance host requires a deliberate persistence and shared-auth design; a single worker alone does not make ephemeral storage durable.
- Stored history includes full review text. Retention, deletion, access auditing, backup encryption, and a privacy notice for a remotely hosted service remain to be defined.

No hosting platform is selected in this Phase 1 report. Cloud Run, Render, and Railway require a separate, current compatibility comparison covering persistent storage, container/model memory, startup time, scaling, single-process authentication, build limits, and cost. Do not treat the local launcher or current SQLite file as a production deployment plan.

## 6. Existing test coverage and current audit checks

The current test source contains 30 backend tests (18 API and 12 ML) and 10 frontend unit/component tests; the saved release report records 4 Playwright Chromium scenarios. Coverage includes model loading/inference, class mapping, SVM explanations, sentiment labels, request validation, CSV processing, API response handling, authentication expiry/logout/rate limiting, CORS for a local Vite origin, history, analytics, and UI flows.

The backend fixture uses an in-memory database for endpoint tests, but module-import database initialization is the isolation concern described above. Existing tests do not establish file-backed persistence across an application restart or access from multiple workers. The CORS test covers a local Vite origin, not the AI Studio preview origin.

Checks actually performed during this Phase 1 audit:

| Check | Result |
|---|---|
| `git status -sb`, local refs, remote URL | Clean before this report; `main` and local `origin/main` ref pointed to commit `311f545`; no network fetch. |
| `git lfs fsck` | Passed: `Git LFS fsck OK`. |
| `.venv\Scripts\python.exe -m pip check` | Passed: no broken requirements in the installed environment. |
| SVM one-review local inference (`python -B`) | Passed with current installed artifacts and dependencies. |
| DistilBERT one-review local inference (`python -B`, `local_files_only=True`) | Passed with current installed artifacts and Transformers 5.3.0. |
| Read-only SQLite integrity and row-count check | Passed: integrity `ok`, 0 review rows. |
| Backend pytest, frontend tests, TypeScript, lint, Playwright, production build | Not run in this read-only Phase 1 audit. The last saved `docs/TESTING_REPORT.md` records previous results; they are not new Phase 1 runs. Backend tests were not launched because importing `backend.main` imports a module that initializes the configured database before the test fixture installs its in-memory override. |
| Live health/HTTP/CORS browser or remote preview integration | Not run. Source was inspected; no remote backend is configured. |

## 7. Required items before deployment preparation

These are findings for later phases, not changes made here:

1. **Resolve the target platform and storage model.** If retaining SQLite, select a host with a persistent volume, constrain the service to one instance/process as required, and test restart persistence and concurrent writes. If selecting managed PostgreSQL, first correct the engine options, add a supported driver, and implement/test schema migrations; do not assume the current URL variable is sufficient.
2. **Make a deployment-specific dependency plan.** Reconcile the eight environment/pin mismatches; create a fresh Python 3.12 environment from the exact intended pins; verify FastAPI/Starlette/multipart, SVM joblib compatibility, DistilBERT load/inference, and security audit results. Avoid broad dependency upgrades without regressions.
3. **Add reproducible hosting configuration.** Decide whether a container is required; define the production ASGI command using the host-provided port and appropriate interface, include LFS material, and define readiness that checks the selected model and database without exposing secrets.
4. **Configure secrets securely.** Set admin username and PBKDF2 hash in host secret settings. Do not put real credentials in Git or `VITE_` variables. Do not paste credentials into chat.
5. **Configure frontend/backend integration.** Set `VITE_API_BASE_URL` to the actual deployed HTTPS API at frontend build time. Add only the exact preview/production origins to `REVIEWRISK_CORS_ORIGINS`. Verify CORS preflight, login, analysis, CSV, and protected calls from the actual browser origin.
6. **Address process-local security state.** Either strictly constrain the demo deployment to a single process/instance and verify proxy client-address behavior, or design shared rate-limit/session revocation storage before scaling. Review token handling, HTTPS, rate-limiting for inference, review-data retention, and operational logging.
7. **Run isolated integration tests.** Set the temporary database environment before importing the app; check health, login, all protected APIs, uploads, model inference, persistence after restart, and CORS. Then run the existing frontend/API suite and browser E2E against the actual backend environment.
8. **Measure resources and test recovery.** Measure startup/cold start, peak memory, batch latency, timeout behavior, SQLite concurrency (if retained), backups, and restoration on the chosen provider. No measurements are claimed in this report.

## 8. Phase 1 conclusion

The repository contains the real FastAPI backend, working local SVM and DistilBERT artifacts, a matching React API client, configured SQLite persistence, and prototype authentication. Local single-review model inference and the current environment's dependency consistency check passed.

The project is **not yet verified for remote deployment or Google AI Studio integration**. Main blockers are the unconfigured HTTPS backend/CORS origin, no hosting configuration or persistent-storage decision, process-local auth state, a generic database URL path that is not presently ready for PostgreSQL, unverified clean installation of the pinned dependencies, and health checks that do not confirm model/database readiness.

**Files changed by Phase 1:** `docs/DEPLOYMENT_AUDIT.md` only. No application source, configuration, tests, model artifacts, dataset, split, backup, or database content was changed. No deployment or GitHub operation was performed.

**Next action:** review this audit. Later phases should proceed only after you approve the required implementation scope and any credentials/platform choices.
