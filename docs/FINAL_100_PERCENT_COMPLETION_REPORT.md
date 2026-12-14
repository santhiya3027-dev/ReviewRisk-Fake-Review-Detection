# ReviewRisk Completion Report

> **Historical snapshot (12 December 2026):** The 84/100 estimate and security scan outputs below predate the 14 December audit. Current test evidence, security-audit limitations, and the updated 85/100 estimate are in [FINAL_ACCEPTANCE_REPORT.md](FINAL_ACCEPTANCE_REPORT.md), [TESTING_REPORT.md](TESTING_REPORT.md), and [ACADEMIC_RELEASE_AUDIT_2026-12-14.md](ACADEMIC_RELEASE_AUDIT_2026-12-14.md). Retain this report as history; do not use its package totals as current.

**Audit date:** 12 December 2026<br>
**Checkout:** current local working tree; no GitHub push performed<br>
**Assessment:** academically demonstrable with documented limitations; not production-ready and not 100% complete.

## Score

The prior audit scored the project **80/100**. Current estimate: **84/100**. The increase reflects the verified directional SVM explanation, improved logout/revocation behavior, login throttling, and expanded passing test coverage. This is an engineering estimate, not a formal academic grade. Remaining high and critical dependency advisories, prototype authentication, Neutral sentiment limitations, and single-process controls prevent a 100 score.

## Implemented and verified

- Default serving model remains the existing validation-calibrated Linear SVM. Saved model/vectorizer files were not changed.
- Individual SVM results now include signed term contributions computed as `TF-IDF feature value × LinearSVC coefficient`, averaged across the fitted `CalibratedClassifierCV` fold estimators. The saved classifier is binary with class order CG=0 and OR=1: negative margins point toward CG; positive margins point toward OR. These are raw decision-margin contributions, not calibrated probabilities, causal explanations, or evidence of fraud.
- Heuristic wording/style observations are separately exposed and labeled as rule-based observations.
- Admin login enforces five attempts per client address within 60 seconds and returns HTTP 429 with `Retry-After`; expired tokens are rejected; logout revokes the active process-local bearer token.
- CG means Computer Generated and OR means Original Review for the Salminen corpus. They are not universal authenticity or fraud labels. Suspicious remains an uncertainty state, not a dataset class. Sentiment is an independent VADER result.

## Test evidence

| Check | Result |
|---|---:|
| Backend: `python -m pytest tests --import-mode=importlib` | 30 passed, 0 failed, 2 warnings |
| Frontend: `npm test -- --reporter=dot` | 10 passed |
| TypeScript: `npx tsc --noEmit` | Passed |
| ESLint: `npm run lint` | Passed, 0 errors, 7 existing warnings |
| Production: `npm run build` | Passed |
| Playwright Chromium | 4 scenarios passed; command exit code 0 |
| Python dependency consistency: `python -m pip check` | Passed, no broken requirements |
| `git diff --check` | Passed; line-ending notices only |

The backend tests used an OS-temporary SQLite database. Playwright used generated credentials and a temporary database; existing database, datasets, splits and models were preserved. E2E results, screenshots and per-test diagnostics are in `frontend/test-results-completion-20261212/`; the HTML report is in `frontend/playwright-report-completion-20261212/`. Browser diagnostics include unavailable external font/image requests in the restricted network; no page exceptions were reported. Expected unauthorized/invalid-input responses appear in diagnostics.

The SVM explanation was directly exercised against the saved artifacts and returned positive and negative term contributions. DistilBERT and SVM inference were previously verified after the selected Python dependency upgrades; no model artifacts were modified in this work.

## Authentication scope and limitations

Added tests cover valid login (fixture setup), invalid credentials, five-attempt throttling/429, `Retry-After`, token expiration, logout revocation, and protected-route rejection. The controls are in memory and scoped to one process. They do not synchronize across Uvicorn workers or restarts; use a shared session/rate-limit store and a maintained identity provider before public deployment. Admin credentials must be supplied through environment configuration; the current token is stored in browser `sessionStorage`, so this remains a supervised local demonstration prototype, not production-grade authentication.

## Dependency security

Fresh Python audit: `uvx --from pip-audit python -m pip_audit -r backend/requirements.txt --format=json` exited 1 and reported 268 advisory records across 12 packages. Package summary: accelerate 1.13.0 (PYSEC-2026-3804; no fix); aiohttp 3.13.3 (41 unique IDs; fixes 3.13.4–3.14.4); multidict 6.7.1 (PYSEC-2026-4244; fix 6.9.1); datasets 4.7.0 (PYSEC-2026-3716; fix 5.0.1); fsspec 2026.2.0 (PYSEC-2026-4217; fix 2026.6.0); Django 5.2.7 (40 IDs; patched 5.2.x versions through 5.2.20); filelock 3.25.1 (36 IDs; listed fixes 4.x); Pillow 12.1.1 (60 IDs; fixes 12.2.0–13.0.0); Pygments 2.19.2 (PYSEC-2026-2987; fix 2.20.0); setuptools 82.0.1 (PYSEC-2026-3447 and GHSA-xmj3-9gf7-h52w; fix 84.1.0); sqlparse 0.5.3 (6 IDs; fix 0.6.0); Torch 2.10.0 (PYSEC-2026-139 no fix listed; PYSEC-2025-194 lists 2.13.0). pip-audit JSON lists IDs and fix versions but not CVSS severity, so per-advisory severity enrichment remains incomplete. Django is not imported by project code. aiohttp/datasets/accelerate are optional Hub/training paths; Pillow/Pygments/sqlparse are optional/tooling paths. Torch serving loads local safetensors and does not use PT2 checkpoint loading or `torch.jit.script`. No update was applied solely from this scan because several packages are optional, have no listed fix, or need compatibility testing. `pip check` passes (dependency consistency only). An attempted `pip-audit --path ..\.venv` returned exit 0 with zero packages scanned and is not counted as a valid environment audit.

Python pins selected earlier remain: python-multipart 0.0.31, Starlette 1.3.1, Transformers 5.10.4, AnyIO 4.14.2, Certifi 2026.10.19, idna 3.15, Requests 2.33.0, urllib3 2.8.0; FastAPI 0.135.1, PyTorch 2.10.0 and Tokenizers 0.22.2 are unchanged.

Fresh `npm audit --audit-level=high` exited 1 with 10 findings: 2 critical, 3 high, 5 moderate. Direct findings: `vitest` 3.2.7 (critical, npm advisory 1193683 and related `@vitest/mocker` path traversal), `vite` 5.4.21 (high; npm IDs 1116229, 1120784, 1242622, 1242651, 1242658, 1242724, 1242730, 1243432), `react-router-dom` 6.30.1 (moderate aggregate; transitive `react-router` high IDs 1124268, 1124272, 1251023, 1251043), `zod` 3.25.76 (high; npm 1243066), and `@tailwindcss/typography` 0.5.20 (moderate; nested parser npm 1243379). Transitive critical `tinypool` (1241260, 1241261), moderate `@vitest/mocker` (1193684, 1242767), `esbuild` (1102341) and `postcss-selector-parser` are also affected. Vitest/tinypool/mocker/esbuild are test/build paths; Vite findings concern local dev server/editor paths. React Router is shipped runtime code and its redirect/route-matching issues are relevant. Zod is shipped, but the constrained-collection finding has not been traced to an attacker-controlled ReviewRisk route. npm proposes major jumps to Vitest 5.1.2, Vite 8.4.2, React Router DOM 7.18.7, Zod 4.6.7 and typography 0.5.4. No upgrade was made without a migration/regression review; no force fix was used.
## ML and data limitations

- The training corpus labels measure computer-generated versus original review text; they do not establish commercial fraud or truthfulness.
- The Suspicious output is uncertainty-based. Risk score is derived from calibrated CG probability; confidence is the larger class probability. Neither is an independently validated fraud probability.
- Neutral sentiment F1 remains **0.0649** and must be described as weak.
- Ott external evaluation remains pending. Its labels must not be merged with Salminen without documented harmonization.
- Generalization outside the recorded Salminen evaluation split is unverified.

## Academic and production readiness

**Academic demo:** conditionally ready for supervised local demonstration. Core review, CSV, dashboard/history, login, browser and model workflows have automated evidence. Present the label semantics, weak Neutral class, audit findings, and auth prototype limitations.

**Production:** not ready. Critical/high npm advisories remain, Python advisory severities and code-path exposure still need per-advisory review, admin controls are process-local and sessionStorage-backed, and external evaluation/generalization remain limited.

## Changed files in this continuation

- `backend/main.py`: login throttling and logout revocation already added in the preceding continuation.
- `tests/test_api.py`: authentication tests and test-state isolation.
- `ml/baseline_predict.py`: averaged fold-level signed feature contributions.
- `tests/test_ml.py`: real saved SVM explanation test.
- `frontend/src/lib/api.ts`, `frontend/src/components/AdminSidebar.tsx`: server logout call and local cleanup.
- `frontend/src/components/ResultDisplay.tsx`, `frontend/src/test/ReviewRiskResults.test.tsx`: distinct model-linked contribution and heuristic presentation.
- `docs/FINAL_100_PERCENT_COMPLETION_REPORT.md`: this report.

Earlier uncommitted edits and untracked files were preserved. No Git push was performed.
