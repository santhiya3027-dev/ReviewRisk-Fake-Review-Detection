# ReviewRisk Release Inventory and Backup Checklist

**Inventory date:** 16 December 2026
**Purpose:** identify the project materials to preserve for academic submission and demonstration.

## Project inventory

| Area | Location / contents | Release note |
| --- | --- | --- |
| React application | `frontend/src/`, `frontend/package.json`, `frontend/package-lock.json` | Application pages, components, client API and locked JavaScript dependencies. |
| Browser E2E | `frontend/e2e/`, `frontend/playwright.config.*`, `frontend/scripts/run-e2e.mjs` | Phase 4 completed 4/4 scenarios in installed Chrome 158.0.8127.108 with exit code 0. A later attempt after landing/navbar refinements could not launch because the Playwright Chromium headless-shell binary was missing; no updated browser pass is claimed. |
| Browser evidence | `frontend/playwright-report/`, `frontend/test-results/`, `.demo-runtime/e2e-output-20261214-hostfix/`, `.demo-runtime/phase4-e2e-94623b917f084cd391901f2f263f90b3/` | The 14 Dec run's artifacts remain preserved. The latest 16 Dec run saved 14 PNG screenshots and 4 diagnostics JSON files in the Phase 4 folder; no prior reports were overwritten. It recorded six external Unsplash DNS failures, handled by the existing local fallback. |
| FastAPI backend | `backend/` | API, request validation, database access, authentication prototype and tests. |
| Python dependencies | `backend/requirements.txt`, `backend/requirements-dev.txt` | Runtime and development dependencies. The local `.venv` is environment-specific; recreate it from these files if needed. |
| Main dataset | `data/raw/fake_reviews_dataset.csv` | 40,432 rows; SHA-256 `ea03422988824bc917b5f7217e3867e27b597c647d5261adfae73cd7a85e1e1a`. Preserve source record and license metadata in `docs/dataset_details.md`. |
| Dataset splits | `data/processed/` | Train 28,282, validation 6,061, test 6,062; do not regenerate for submission. |
| Serving model | `models/baselines/` | Calibrated Linear SVM artifacts and vectorizer are the current serving path. |
| Alternative model | `models/fake_review_bert/` | Restored `model.safetensors`, 267,832,560 bytes; SHA-256 `51f8b95eaff2e236793cb4e6b0671a43405a5f66e73c94b04e1a32ce84b53edd`. Do not replace. |
| Evaluation outputs | `models/baselines/comparison_report.json`, `models/results/` | Stored model and sentiment results referenced in the reports. |
| Main SQLite DB | `reviews.db` | User/application history. The final E2E used a temporary DB. Do not reset or replace this file. |
| Documentation | `README.md`, `docs/` | Setup, architecture, dataset, methodology, evaluation, API, acceptance, testing, manual, demo checklist, viva Q&A and this inventory. |
| Backups | `backups/` | Existing dated project snapshots. This academic-release update's pre-change files are preserved under `backups/pre-academic-release-20261214/`. Retain all backup directories. |

## Latest working-tree release checks (16 December 2026)

- Backend: **30 passed, exit 0**; see the current [testing report](TESTING_REPORT.md). Earlier 52-, 26-, and 30-test summaries are snapshots from prior runs.
- Frontend: **10 tests passed**, TypeScript passed, ESLint passed with 7 warnings, production build passed to a separate ignored output directory.
- Python dependency consistency: `pip check` passed with no broken installed requirements; this is not a security scan or clean-install proof.
- Local Git LFS: `git lfs fsck --objects` passed. This verifies local objects, not GitHub LFS availability.
- Playwright: the Phase 4 real-Chrome run passed **4/4, exit 0**; its screenshots and diagnostics remain in `.demo-runtime/phase4-e2e-94623b917f084cd391901f2f263f90b3/`. The later attempt on the current working tree exited **1** because `chromium_headless_shell` was unavailable; one scenario failed at launch and three did not run. See `TESTING_REPORT.md`.
- npm/Python security scans were not completed in this release pass. Registry/DNS and missing `pip-audit` limitations are recorded in `PHASE5_PORTABILITY_AUDIT.md`.
- The read-only `git ls-remote origin` query returned no refs, while the web view showed an older three-commit listing. Treat the web listing as potentially cached; verify direct remote refs again before any push. No fetch, merge, or history reconciliation has been performed.
- Git LFS is required to retrieve the dataset and model files on a new laptop. Follow the clone and `git lfs pull` steps in `README.md`.

## Before hand-in checklist

- [ ] Keep a separate copy of the whole project folder, including `data/`, `models/`, `reviews.db`, `backups/`, and E2E evidence.
- [ ] Compare the dataset and model hashes above against the hand-in copy.
- [ ] Confirm processed split files and saved model artifacts are present; do not rerun preparation or training against the submission copy.
- [ ] Keep `reviews.db` intact. For the live demonstration, use the temporary database commands in the README and user manual.
- [ ] Do not include real credentials. Use temporary demo credentials and do not expose the prototype admin endpoint to a public network.
- [ ] Retain the actual test report and screenshots with the submitted documentation.
- [ ] If packaging a ZIP, extract it to a second directory and verify file presence, paths, checksums, and startup before submitting that copy.
- [ ] Keep a second backup on a separate drive or institutional storage, subject to dataset licensing and institutional data handling rules.

This document records what was inspected; it does not claim that a new full-project archive was created in this release-preparation step.
