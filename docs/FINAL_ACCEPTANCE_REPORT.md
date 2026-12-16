# ReviewRisk Final Acceptance Report

**Assessment date:** 14 December 2026 (historical score snapshot)
**Estimate at that assessment:** **85/100** for the supervised-demo and BE CSE academic scope. This is a transparent engineering estimate, not a formal grade.
**Verdict at that assessment:** **READY WITH MINOR FIXES** for a supervised localhost demonstration when limitations are disclosed. **Not production-ready.**

> **Phase 4 update (16 December 2026):** Fresh regression results are recorded in [`TESTING_REPORT.md`](TESTING_REPORT.md): backend 30/30, frontend 10/10, TypeScript and production build passed, ESLint passed with seven existing warnings, and real Chrome E2E passed 4/4 with exit code 0. The mobile drawer and chart were verified after the transition settled; the local demo-shop fallback rendered for all six remote image failures. No new application UI defect was confirmed. This phase did not rescore the category table below, so 85/100 is historical; the current overall completion estimate is stated separately in the Phase 4 completion response. The project remains suitable only for a supervised local demonstration and is not production-ready.

## Score basis

| Category | Score | Evidence / deduction |
| --- | ---: | --- |
| Core workflows | 25/25 | Real Chromium E2E verified individual review, all authenticity display states, sentiment examples, CSV batch/validation/export, dashboard, history, filters, pagination, admin login/logout, protected routes, and mobile layout. |
| ML and research evidence | 18/25 | SVM results are reproducibly documented on one Salminen held-out split. DistilBERT performance is weak (macro-F1 0.5027), VADER Neutral F1 is 0.0649, and Ott external evaluation is pending. |
| Testing and stability | 19/20 | 30 backend, 10 frontend, 4 Chromium E2E tests plus TypeScript, lint and production build passed. Existing local environment does not verify a clean install from pinned requirements; npm/pip security scans were blocked. |
| Security | 10/15 | Password hashing, rate limiting, expiry, logout revocation, protected APIs, bounded uploads and safe local launcher are tested. Admin state is process-local/prototype-grade and dependency advisories remain unresolved. |
| Documentation and portability | 13/15 | Setup, LFS, tests, data/model caveats, audit, manual and backup instructions are aligned. Clean setup on a second Windows laptop and remote LFS restoration are not verified. |

## Verification recorded on 14 December 2026 (historical)

See [`TESTING_REPORT.md`](TESTING_REPORT.md) for command details, outputs and browser artifacts. The following results were recorded on 14 December:

- Backend: **30 passed**, exit 0.
- Frontend: **10 passed**, exit 0.
- TypeScript: passed, exit 0.
- ESLint: passed, exit 0; 7 existing Fast Refresh warnings.
- Production build: passed, exit 0, written to an ignored audit folder.
- Playwright Chromium: **4 passed**, exit 0 (40.8 seconds after the loopback Vite host fix), with 13 screenshots and 4 diagnostics files in `.demo-runtime/e2e-output-20261214-hostfix/`.
- Python `pip check`: passed, no broken installed requirements.
- PowerShell launcher smoke: live SVM check, FastAPI `/health`, frontend HTTP 200, restoration of caller environment variables, safe process shutdown and closed test ports; combined command exit 0.
- `npm audit --json`: attempted but **failed with exit 1** before advisory data because DNS could not resolve `registry.npmjs.org`.
- `pip-audit`: not installed; no fresh Python CVE scan ran. A prior `uvx` attempt was unavailable offline.

The prior documented npm counts (10 and 19) are snapshots from different lock states and are not current totals. A historical Python scanner output reported 268 package-advisory records without complete severity enrichment. These are not comparable current audit results. Known package advisories and compatibility notes are bounded in [`ACADEMIC_RELEASE_AUDIT_2026-12-14.md`](ACADEMIC_RELEASE_AUDIT_2026-12-14.md); no claim of zero vulnerabilities is made.

## ML and dataset interpretation

The training corpus is Salminen et al. Product-review labels remain **CG = Computer Generated (0)** and **OR = Original Review (1)**. They are corpus categories, not universal truth/fraud labels. The UI's `Suspicious` state is a validation-derived uncertainty/abstention output, not a third ground-truth class. Sentiment is computed independently from authenticity.

Saved held-out results on the same 6,062-row Salminen test split:

| Model | Accuracy | Macro-F1 |
| --- | ---: | ---: |
| TF-IDF + Logistic Regression | 0.9302 | 0.9302 |
| TF-IDF + calibrated Linear SVM (serving default) | 0.9452 | 0.9452 |
| Hashed text/linguistic features + Random Forest | 0.8451 | 0.8451 |
| Restored DistilBERT | 0.5836 | 0.5027 |

The saved split has no normalized-text or duplicate-group overlap across train, validation and test. Vectorizer/model fitting uses training rows; selection/calibration use validation rows; the test split is reporting-only. No model, split, or result was changed in this release work. DistilBERT's confusion matrix is strongly skewed toward predicting CG for true OR reviews; its result is not a reliable serving alternative. VADER's 0.7593 accuracy and 0.4206 macro-F1 are measured against rating-derived weak labels, and **Neutral F1 is only 0.0649**. Ott hotel truthful/deceptive evaluation remains pending and separate.

## Security and stability limitations

- The admin design supports one configured account. Passwords are PBKDF2-SHA256 hashed; five failed attempts per client address per 60 seconds return 429 with `Retry-After`; bearer tokens expire after eight hours; logout revokes the active token. Rate-limit and revocation state are in memory and do not synchronize across workers or restarts. Tokens are kept in browser `sessionStorage`. This is not production authentication.
- The package audit is incomplete because the registry and Python scanner were unavailable. No blind or major dependency upgrades were applied. The unused Zod, Django, and sqlparse declarations were removed; the local `node_modules` still has an extraneous Zod copy until a clean `npm ci`.
- The existing `.venv` version set differs from some exact Python requirement pins. `pip check` only verifies installed dependency consistency; it does not prove the pinned clean-install path.
- The SVM and transformer artifacts are local and were preserved. Another-laptop Git LFS retrieval was not tested. Follow README instructions and verify artifact sizes/hashes before demo use.
- The demo-shop's remote product imagery can be unavailable offline; it is separate from analysis functionality.

## Readiness and release actions

**BE CSE submission:** suitable for a supervised demonstration and academic review if the report/viva clearly states the corpus-bound label meaning, weak DistilBERT and Neutral results, pending Ott evaluation, and prototype admin security. Run the Windows setup steps from [`README.md`](../README.md) and, if possible, verify them from a clean Python 3.12 environment on a second laptop before final hand-in.

**Production/public deployment:** not ready. Resolve current dependency audit findings with a network-enabled scan, migrate to shared authentication/rate-limit/revocation storage, and complete privacy/retention and deployment security review before exposure.

No Git commit, history rewrite, or push was performed. Existing project history, model/data artifacts, split files, `reviews.db`, and pre-existing untracked files were preserved. Pre-change backups for this update are under `backups/pre-academic-release-20261214/`.
