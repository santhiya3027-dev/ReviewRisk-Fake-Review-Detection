# ReviewRisk Release Inventory and Backup Checklist

**Inventory date:** 12 December 2026  
**Purpose:** identify the project materials to preserve for academic submission and demonstration.

## Project inventory

| Area | Location / contents | Release note |
| --- | --- | --- |
| React application | `frontend/src/`, `frontend/package.json`, `frontend/package-lock.json` | Application pages, components, client API and locked JavaScript dependencies. |
| Browser E2E | `frontend/e2e/`, `frontend/playwright.config.*`, `frontend/scripts/run-e2e.mjs` | Four Chromium scenarios; the final run exited 0. |
| Browser evidence | `frontend/playwright-report/`, `frontend/test-results/` | HTML report, screenshots, diagnostics and `.last-run.json`. Preserve as test evidence; generated artifacts may be ignored by Git. |
| FastAPI backend | `backend/` | API, request validation, database access, authentication prototype and tests. |
| Python dependencies | `backend/requirements.txt`, `backend/requirements-dev.txt` | Runtime and development dependencies. The local `.venv` is environment-specific; recreate it from these files if needed. |
| Main dataset | `data/raw/fake_reviews_dataset.csv` | 40,432 rows; SHA-256 `ea03422988824bc917b5f7217e3867e27b597c647d5261adfae73cd7a85e1e1a`. Preserve source record and license metadata in `docs/dataset_details.md`. |
| Dataset splits | `data/processed/` | Train 28,282, validation 6,061, test 6,062; do not regenerate for submission. |
| Serving model | `models/baselines/` | Calibrated Linear SVM artifacts and vectorizer are the current serving path. |
| Alternative model | `models/fake_review_bert/` | Restored `model.safetensors`, 267,832,560 bytes; SHA-256 `51f8b95eaff2e236793cb4e6b0671a43405a5f66e73c94b04e1a32ce84b53edd`. Do not replace. |
| Evaluation outputs | `models/baselines/comparison_report.json`, `models/results/` | Stored model and sentiment results referenced in the reports. |
| Main SQLite DB | `reviews.db` | User/application history. The final E2E used a temporary DB. Do not reset or replace this file. |
| Documentation | `README.md`, `docs/` | Setup, architecture, dataset, methodology, evaluation, API, acceptance, testing, manual, demo checklist, viva Q&A and this inventory. |
| Backups | `backups/` | Existing dated project snapshots. The documentation changes were backed up at `backups/pre-academic-submission-docs-20261212/`. Retain all backup directories. |

## Current release checks

- Backend: 52 passed.
- Python dependency check: no broken requirements.
- Frontend: 9 tests passed; TypeScript check and production build passed.
- ESLint: passed with zero errors and seven React Fast Refresh warnings.
- Playwright Chromium: 4 passed, command exit code 0; test summary and evidence are in `frontend/playwright-report/` and `frontend/test-results/`.
- There is no `.git` metadata in the current project folder, so a commit/tag or Git-based integrity snapshot could not be made or verified.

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
