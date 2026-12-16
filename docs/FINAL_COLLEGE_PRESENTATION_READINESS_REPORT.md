# ReviewRisk College Presentation Readiness

**Verification date:** 12 December 2026<br>
**Project:** ReviewRisk – AI-Powered Fake Review Detection and Sentiment Analysis System<br>
**Verdict: CONDITIONALLY READY; CURRENT UI BROWSER RECHECK PENDING**

> **Status update (16 December 2026):** The detailed workflow descriptions and timing below are retained from the 12 December snapshot. Phase 4 verified backend 30 passed, frontend 10 passed, TypeScript and production build passed, ESLint passed with 7 warnings, and 4/4 real Chrome E2E scenarios passed with exit code 0. A later regression after the landing/navbar refinements again passed backend/frontend tests, TypeScript, ESLint, build, `pip check`, and local LFS integrity. Its Playwright attempt exited 1 before browser execution because Chromium headless-shell was unavailable: one scenario failed at launch and three did not run. The saved Phase 4 screenshots therefore remain the prior browser baseline; the refined UI still needs a browser recheck at the target viewports. The six Unsplash failures in Phase 4 rendered local fallbacks. Security audit limitations remain documented in the 14 December and Phase 5 reports. Use for a supervised local demonstration after the browser recheck; the project is not production-ready.

This verdict applies to a supervised, localhost demonstration using the checked-in application and saved artifacts. It does not mean production-ready or externally validated.

## Summary

- The launcher started FastAPI and Vite on alternate loopback ports, received HTTP 200 from the backend health endpoint, and then stopped only its recorded processes. The start-and-stop command completed with exit code 0.
- Playwright ran the real React frontend against a real FastAPI process in Chromium. All four scenarios passed; the command exited 0 and the runner cleaned up both server processes.
- The original `reviews.db` SHA-256 remains `E2CA75301E502A4FE424AB39F7CE82A862E7CB93997F5F04515F0788F51FB9B5`. The launcher and E2E tests used temporary SQLite databases. No model, dataset, or split was changed.
- No visible interactive Chrome session was driven. The final Phase 4 run used headless Playwright with the installed Google Chrome 158.0.8127.108 executable; it did not use Playwright's bundled Chromium.

## Feature verification

| Workflow | Result and evidence |
| --- | --- |
| Startup and health | **Passed.** `scripts/start-demo.ps1 -BackendPort 18000 -FrontendPort 18080 -NoBrowser` reported SVM/TF-IDF ready, frontend ready, and `/health` healthy. Its temporary demo database was `.demo-runtime/reviews-demo-20261212-173054.sqlite`. `scripts/stop-demo.ps1` stopped both recorded processes; the combined command exited 0. |
| Serving SVM and TF-IDF | **Passed.** Startup preflight performed a saved-model inference; the API health response identified `tfidf_linear_svm_calibrated` as available. E2E health checks also confirmed the serving classifier. |
| DistilBERT | **Passed for loading and one inference.** The existing local weights loaded (104 tensors reported by Transformers) and `ml.predict.predict_review` returned a result for a synthetic review with corpus label OR. Linear SVM remains the serving default. This is not a new evaluation result. |
| Individual review and authenticity | **Passed in Chromium.** Empty-input validation and Likely Genuine, Suspicious, and Likely Fake display cases were exercised through the frontend and API. Risk, model confidence, corpus label meanings, and interpretation were visible. |
| SVM explanations | **Passed in Chromium.** The page rendered Linear SVM term contributions and identified them as raw LinearSVC margins averaged over calibration folds, separate from calibrated class probabilities. Heuristic observations remain separately labeled. |
| Sentiment | **Passed in Chromium.** Positive, Negative, and Neutral display cases were exercised separately from authenticity. Model quality remains limited: Neutral F1 is 0.0649. |
| CSV batch | **Passed in Chromium.** A synthetic 52-row upload produced row results and batch aggregates; detailed CSV download contents and row count were checked. Missing text header and blank review validations returned expected HTTP 422 errors with visible messages. The separate three-row presentation CSV was also submitted through the FastAPI test client with a temporary database; it returned three row results. |
| Dashboard and persistence | **Passed in Chromium.** Admin dashboard aggregate count and chart rendered against the E2E temporary DB populated by submitted reviews. History showed the persisted rows. |
| History | **Passed in Chromium.** Search, category, sentiment, date query, pagination, and CSV export were exercised. |
| Admin authentication | **Passed in Chromium/API.** Invalid login was rejected, test-only valid login opened protected pages, logout revoked the bearer token (re-use returned 401), and navigating to the protected dashboard after logout redirected to login. The E2E harness generated disposable credentials. |
| Responsive layout | **Passed at tested viewports.** Landing and admin dashboard were checked at 390×844 mobile size; horizontal overflow assertions passed. The desktop viewport was 1366×900. |
| Shutdown | **Passed.** The launcher stop script verified each recorded PID using executable path and process start time, stopped both servers without force-kill, and returned exit code 0. Temporary logs and databases were retained. |

## Browser evidence

The final Playwright run used:

```powershell
$env:PLAYWRIGHT_BROWSERS_PATH = 'C:\Users\Surya\.codex\visualizations\2026\12\10\01a25e81-338a-7723-bd4d-f4024b786e74\reviewrisk-playwright-browsers'
$env:PLAYWRIGHT_HTML_OUTPUT_DIR = 'playwright-report-college-demo-20261212'
npm run test:e2e -- --output=test-results-college-demo-20261212
```

Result: **4 passed, 0 failed, exit code 0, 52.8 seconds**. The JSON summary reports `passed` with an empty failed-test list. The run saved 13 PNG screenshots and four browser diagnostic JSON files.

- HTML report: [`frontend/playwright-report-college-demo-20261212/index.html`](../frontend/playwright-report-college-demo-20261212/index.html)
- Screenshots and diagnostics: [`frontend/test-results-college-demo-20261212/`](../frontend/test-results-college-demo-20261212/)

The diagnostics contain no unhandled page exceptions and no failed ReviewRisk API requests. Expected 401 unauthorized and 422 invalid-CSV responses appear as browser console errors. Several Unsplash product images fail DNS resolution in this environment, and Vite module requests are aborted during route changes. These do not block analysis or the demo shop route, but product photos may be unavailable offline. The Google Fonts runtime request was removed; system fonts are used.

**Phase 4 browser evidence (16 December):** The final run saved 14 screenshots and four diagnostics JSON files under [`../.demo-runtime/phase4-e2e-94623b917f084cd391901f2f263f90b3/`](../.demo-runtime/phase4-e2e-94623b917f084cd391901f2f263f90b3/). It recorded zero uncaught page errors and zero failed local/API requests. The six Unsplash image requests failed with `ERR_NAME_NOT_RESOLVED`; all six cards showed the existing local icon/text fallback. The mobile dashboard screenshots show both the open drawer over its overlay and the settled closed state, with the chart within the viewport and no horizontal overflow. The test run disabled video in a temporary Playwright config because ffmpeg is missing; it did not overwrite earlier HTML reports.

## Automated checks

| Command | Result |
| --- | --- |
| `.\.venv\Scripts\python.exe -m pytest tests --import-mode=importlib` | **Passed:** 30 tests, exit 0 (48.43 s). |
| `npm test` | **Passed:** 10 tests across 4 files, exit 0. React Router emitted upgrade future-flag warnings. |
| `npx tsc --noEmit` | **Passed:** exit 0. |
| `npm run lint` | **Passed:** 0 errors, 7 existing Fast Refresh warnings, exit 0. |
| `npm run build` | **Passed:** Vite production build, exit 0. |
| `npm run test:e2e -- --output=test-results-college-demo-20261212` | **Passed:** 4 Chromium scenarios, exit 0; screenshots/report saved. |
| `.\.venv\Scripts\python.exe -m pip check` | **Passed:** no broken requirements, exit 0. |

The backend suite and production build were run before the final E2E test-file-only edit. Frontend unit tests, TypeScript, ESLint, and pip check were rerun after that edit; the full browser suite was also rerun. README, runbook, and report edits do not change runtime code. PowerShell start/stop was tested separately after the launcher changes.

## ML and dataset interpretation

The training target remains the Salminen corpus distinction: **CG = Computer Generated** and **OR = Original Review**. These labels do not prove fraud or authenticity in general. **Suspicious** is an uncertainty-based abstention output, not a third dataset label. Risk is derived from calibrated P(CG); confidence is the maximum class probability. Sentiment is an independent VADER result.

The project’s stored held-out Salminen results are documented in [`docs/model_evaluation.md`](model_evaluation.md): calibrated Linear SVM accuracy/macro-F1 0.9452/0.9452; Logistic Regression 0.9302/0.9302; Random Forest 0.8451/0.8451; DistilBERT 0.5836/0.5027. These are previously stored evaluations, not recomputed by this demo check. Sentiment accuracy is 0.7593, macro-F1 0.4206, and Neutral F1 **0.0649** against rating-derived weak labels. Ott external evaluation remains pending and separate.

The authored three-row CSV at [`data/demo/presentation_reviews.csv`](../data/demo/presentation_reviews.csv) is synthetic. In the recorded FastAPI test-client run, its rows were classified Likely Genuine with sentiment Positive, Negative, and Neutral respectively. Those predictions are examples, not guarantees or performance evidence.

## Security and remaining limitations

- The admin system is for supervised demonstration only: one configured account, PBKDF2-SHA256 password hashing, five failed attempts per client address per 60-second window, eight-hour in-memory bearer tokens, logout revocation, and browser `sessionStorage`. Rate-limit and revocation state are process-local; use one backend worker. No public exposure or production credentials.
- The previous completion report's 10 npm findings and the historical Python scan's 268 advisory records across 12 packages are dated snapshots, not current results. The 14 December `npm audit --json` attempt failed before returning advisory data because registry.npmjs.org did not resolve; `pip-audit` was unavailable. `pip check` only verifies dependency consistency. The current audit lists known package issues and explicitly records that the complete scan remains unresolved.
- Ott cross-dataset evaluation is pending. Model generalization beyond the Salminen held-out split is not established.
- Neutral sentiment performance is weak; do not present neutral output as reliable ground truth.
- The demo shop still requests remote Unsplash photos. When DNS is unavailable the local icon/text fallback displays, while the browser records external-resource errors; this is cosmetic and does not affect analysis.
- No visible desktop Chrome window was used. Headless Playwright E2E ran against the installed Chrome executable and passed.
- No GitHub push was performed during this demo-verification task; working-tree edits and untracked files were preserved at that point. A separate local release commit was prepared afterward.

## Presentation-day PowerShell procedure

1. Open **Windows PowerShell 5.1** and run:

   ```powershell
   Set-Location 'C:\path\to\ReviewRisk' # replace with your actual checkout folder
   .\scripts\start-demo.ps1
   ```

2. Enter a temporary admin password at the hidden prompt. The username is `demo-admin`; the launcher passes only a password hash to FastAPI.
3. Wait for both readiness messages. Open <http://127.0.0.1:8080>. Check <http://127.0.0.1:8000/health> if needed.
4. Demonstrate an individual review, upload `data/demo/presentation_reviews.csv`, show dashboard/history, export, then log out.
5. From the same project root, shut down safely:

   ```powershell
   .\scripts\stop-demo.ps1
   ```

If a requested port is occupied, the launcher identifies its listener and exits without terminating it. Inspect the PID before selecting alternate ports, for example `.\scripts\start-demo.ps1 -BackendPort 8001 -FrontendPort 8081 -NoBrowser`. Logs, process state, and the temporary demo database remain under `.demo-runtime`; the original `reviews.db` stays untouched.

## Files changed for this stabilization

- `scripts/start-demo.ps1`, `scripts/stop-demo.ps1`: PowerShell demo startup, health checks, temporary DB/admin setup, and safe process cleanup. Listener inspection was changed to avoid a CIM access failure in this environment; cleanup validates recorded process executable and start time.
- `data/demo/presentation_reviews.csv`: three authored synthetic examples.
- `frontend/e2e/reviewrisk.spec.ts`: preserved all four browser scenarios and added checks for SVM explanations, date filtering, logout revocation, protected-route redirects, demo-shop image fallbacks, settled mobile drawer open/close/navigation states, chart bounds, and horizontal overflow.
- `frontend/src/index.css`: removed the remote Google Fonts import so typography falls back locally.
- `docs/FINAL_COLLEGE_DEMO_RUNBOOK.md`, `README.md`: launcher, current authentication limits, and presentation steps.
- `.gitattributes`, `.gitignore`: keep the small demo CSV as ordinary text, retain LFS for datasets/models, and ignore demo runtime artifacts.
- `docs/FINAL_COLLEGE_PRESENTATION_READINESS_REPORT.md`: this evidence-based report.

Other dirty or untracked repository files visible before this task were left in place and not reset or discarded.
