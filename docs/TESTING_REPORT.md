# ReviewRisk Final Testing Report

**Verification date:** 14 December 2026
**Scope:** current working tree; no training, split regeneration, source dataset edits, serving-model replacement, or changes to `reviews.db`.

## Release checks run in this audit

| Area | Command and working directory | Result |
| --- | --- | --- |
| Backend tests | `..\.venv\Scripts\python.exe -B -m pytest -p no:cacheprovider tests --import-mode=importlib` from project root | **30 passed, exit 0**, 166.00 s. |
| Frontend tests | `npm test` from `frontend` | **10 passed** across 4 files, exit 0. React Router emitted two future-flag warning types. |
| TypeScript | `npx tsc --noEmit` from `frontend` | **Passed, exit 0.** |
| ESLint | `npm run lint` from `frontend` | **Passed, exit 0;** 0 errors and 7 existing `react-refresh/only-export-components` warnings. The first concurrent lint attempt failed because the simultaneous build temporarily moved a Vite config; the serial rerun passed. |
| Production build | `npm run build -- --outDir ..\.demo-runtime\release-build-20261214` from `frontend` | **Passed, exit 0.** Output was directed to an ignored audit folder so the existing `frontend/dist` was not replaced. |
| Playwright Chromium E2E | Set `PLAYWRIGHT_BROWSERS_PATH` to the existing Chromium cache, then run `npm run test:e2e -- --reporter=list --output ..\.demo-runtime\e2e-output-20261214-hostfix` from `frontend` | **4 passed, exit 0** (40.8 s). The harness started and stopped owned FastAPI/Vite children after the loopback default-host change. |
| Python dependency consistency | `..\.venv\Scripts\python.exe -m pip check` from project root | **No broken requirements found, exit 0.** This checks installed dependency consistency, not CVEs or exact agreement with every manifest pin. |
| npm security audit | `npm audit --json` from `frontend` | **Unable to obtain audit data, exit 1:** DNS resolution for `registry.npmjs.org` failed (`ENOTFOUND`). No current finding count can be inferred from this command. |
| Python security audit | `..\.venv\Scripts\python.exe -m pip_audit` from project root | **Unavailable, exit 1:** `pip_audit` is not installed. The offline `uvx` path was also unavailable in the environment; historical scanner totals are not a fresh audit. |

The active backend suite contains 30 tests. Older documents that state 52, 30, or 26 are audit-time snapshots; this table is the current run. E2E test results use generated credentials and a temporary SQLite database. The current output, 13 screenshots, four diagnostics JSON files, and `.last-run.json` are under ignored `.demo-runtime/e2e-output-20261214-hostfix/`; the prior same-day E2E output remains preserved in `.demo-runtime/e2e-output-20261214/`. The run used the existing Chromium cache at `C:\Users\Surya\.codex\visualizations\2026\12\10\01a25e81-338a-7723-bd4d-f4024b786e74\reviewrisk-playwright-browsers` and overrode the reporter to `list`, so it did not replace previously saved HTML reports.

## Browser workflows verified

Playwright exercised the real React frontend connected to a live FastAPI backend in Chromium:

| Scenario | Verified behavior |
| --- | --- |
| Landing/public navigation | Landing page title/content, navigation to Detect, Demo Shop route, mobile menu, and mobile width without horizontal overflow. |
| Individual review | Empty input validation; Likely Genuine, Suspicious, and Likely Fake results; Positive, Negative, and Neutral labels; distinct risk/confidence; CG/OR meaning; Linear SVM term contributions. |
| CSV batch | 52 synthetic rows; aggregate and sentiment counts; row-level output; downloaded CSV content/row count; missing text-column and blank-review errors. The API returned the expected 422 validation responses for invalid inputs. |
| Admin/dashboard/history | Unauthorized API request returns 401; protected page redirects; invalid and valid login; dashboard aggregate and chart; mobile dashboard layout; 50-row initial history page plus pagination to 58; search, category, sentiment, and date filters; CSV export; logout token revocation and protected-route redirect. |

Captured diagnostics report zero uncaught page exceptions and zero failed ReviewRisk API requests in the four scenarios. Browser console errors were the expected 401 unauthorized and two 422 invalid-CSV responses. The landing/demo-shop test recorded seven `ERR_ABORTED` requests caused by navigation or leaving the route; the fixture explicitly ignores these aborted requests. No successful DNS failure was recorded in this run. External Unsplash photos can still require network access outside the checked workflows.

## Windows launcher check

The actual PowerShell launcher was run on 14 December with test-only ports 18000/18080, a temporary database under `.demo-runtime`, and a temporary password entered through the hidden prompt. Startup verified the saved SVM/TF-IDF inference, `/health` returned a healthy serving classifier, and the Vite frontend returned HTTP 200. Existing caller values for `REVIEWRISK_ADMIN_USERNAME`, `VITE_API_BASE_URL`, and `PYTHONPATH` were restored after the launcher returned. `scripts/stop-demo.ps1` stopped the two recorded live processes, removed only its process-state file, and left both test ports closed according to `netstat`; the combined smoke command completed with **exit 0**.

This check exposed and fixed a PowerShell timestamp parsing bug in `scripts/stop-demo.ps1`: `ConvertFrom-Json` can turn ISO timestamps into localized `DateTime` objects, which the old cleanup path attempted to parse as text. The launcher environment-restoration fix is in `scripts/start-demo.ps1`. The default Vite host was also restricted to loopback because the existing Vite package is covered by a critical dev-server advisory. A plain Vite CLI start without a host override returned HTTP 200 and logged its local URL as `127.0.0.1`; a concurrent `netstat` query did not expose a listener row while that HTTP request succeeded, so this check verifies the configuration and Vite readiness output rather than a second-machine network probe. The PowerShell scripts parse successfully. This verifies this machine's startup path; it is not a clean-install verification on a second laptop.

## Stored ML results and data integrity

Stored results were read from the repository JSON artifacts; they were not recomputed by retraining or retuning during this verification.

### Authenticity

The corpus target mapping is **CG = Computer Generated (0)** and **OR = Original Review (1)**. Neither dataset category is universal proof of fraud or authenticity. `Suspicious` is an uncertainty/abstention display state, not a third supervised label.

| Model | Accuracy | Macro-F1 | Brier for CG | ECE, 10 bins |
| --- | ---: | ---: | ---: | ---: |
| TF-IDF + Logistic Regression | 0.9302 | 0.9302 | 0.0616 | 0.0899 |
| TF-IDF + calibrated Linear SVM (serving default) | 0.9452 | 0.9452 | 0.0421 | 0.0284 |
| Hashed text/linguistic features + Random Forest | 0.8451 | 0.8451 | 0.1241 | 0.1193 |
| Restored DistilBERT | 0.5836 | 0.5027 | 0.2303 | 0.1051 |

All use the saved 6,062-row Salminen held-out test split. DistilBERT's stored confusion matrix is `[[2992, 37], [2487, 546]]` (true CG/OR rows; predicted CG/OR columns), so it has weak OR recall at the 0.5 threshold and is not the serving model. The saved protocol uses train-only vectorizer/model fitting and validation-only model selection/calibration; the held-out test is not used for those choices. A read-only check on the three split files found zero normalized review-text overlaps and zero duplicate-group ID overlaps across train, validation, and test.

### Sentiment

VADER operates independently of authenticity. Its stored held-out metrics are 0.7593 accuracy and 0.4206 macro-F1 against rating-derived weak labels; **Neutral F1 is 0.0649** (support 547). Star ratings are imperfect proxies for text sentiment. This Neutral result is weak and must be disclosed; no test-set retuning was done.

### Dataset and database

The source Salminen CSV contains 40,432 rows and columns `category`, `rating`, `label`, and `text_`; the dataset loader normalizes `text_` to `review_text`. The stored validation report records 12 exact duplicate rows, 27 repeated normalized texts after the first occurrence, no missing/blank values, and no conflicting labels. The saved split counts are 28,282 train / 6,061 validation / 6,062 test. Dataset source, attribution, and recorded license metadata are in [`dataset_details.md`](dataset_details.md). The Ott hotel corpus remains a separate, pending supplementary evaluation.

`reviews.db` was checked with a read-only SQLite connection after these tests: `PRAGMA integrity_check` returned `ok`, table `review_logs` had 0 rows, and the SHA-256 remained `e2ca75301e502a4fe424ab39f7ce82a862e7cb93997f5f04515f0788f51fb9b5`. The E2E and launcher used isolated temporary databases. No dataset, split, or model artifact was written by the checks.

## Dependency and cross-laptop limitations

- Earlier reports record different npm totals (10 versus 19) and one historical Python scan reported 268 advisory records across 12 packages. Those are not current counts. The 14 December npm audit could not reach the registry, and `pip-audit` could not run; see [`ACADEMIC_RELEASE_AUDIT_2026-12-14.md`](ACADEMIC_RELEASE_AUDIT_2026-12-14.md) for package-level triage and mitigations. Do not claim a clean or zero-vulnerability result.
- The manifest cleanup removed the unused direct `zod`, Django, and `sqlparse` requirements; the active source did not import them. The existing `node_modules` has an extraneous copy of Zod until a clean `npm ci`; no source files import it. Vite remains on 5.4.21, but the app's default and documented launcher bind loopback to mitigate its network-exposure precondition. No trained model or Python runtime library was upgraded in this pass.
- The installed `.venv` does not exactly match several Python pins in `backend/requirements.txt`; `pip check` alone does not prove a clean install from those pins. A clean Python 3.12 install and full regression on a second Windows laptop remain unverified.
- The README now instructs users to install Git LFS and run `git lfs pull`. A clean clone/LFS retrieval on a second machine was not verified in this pass.
- Admin authentication remains a single-process supervised-demo prototype. Password hashes are PBKDF2-SHA256, five failures per client address per 60 seconds are throttled, tokens expire after eight hours, and logout revokes the token in the active process. The token is stored in `sessionStorage`; rate-limit/revocation state is not shared across workers or restarts. Do not expose this service publicly or claim production authentication.
- Ott evaluation is pending. DistilBERT quality is materially below the SVM, and Neutral sentiment F1 remains 0.0649. These are research limitations, not hidden or tuned away.

**Readiness:** suitable for a supervised local BE CSE demonstration when the listed limitations are disclosed. **Not production-ready.**
