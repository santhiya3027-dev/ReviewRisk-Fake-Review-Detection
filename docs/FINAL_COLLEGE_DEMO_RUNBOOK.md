# ReviewRisk College Demo Runbook

For a supervised Windows localhost demonstration of the existing ReviewRisk project. The launcher selects the saved calibrated Linear SVM, a fresh temporary SQLite database, loopback-only ports, one FastAPI worker, and temporary admin credentials. It never selects or modifies the original `reviews.db`.

## Required software

- Windows PowerShell 5.1 or later.
- Python 3.12 and the existing project `.venv`.
- Node.js and npm.
- Frontend packages already installed under `frontend/node_modules`.
- Saved serving files: `models/baselines/tfidf_linear_svm_calibrated.joblib` and `models/baselines/tfidf_vectorizer.joblib`.
- Chromium is needed only for Playwright E2E, not for running the app.

## One-time environment setup

Open PowerShell and enter the project root:

```powershell
Set-Location 'C:\path\to\ReviewRisk' # replace with your actual checkout folder
```

If the virtual environment does not exist, create it once and install the checked-in pins:

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
.\.venv\Scripts\python.exe -m pip install -r backend\requirements-dev.txt
Push-Location frontend
npm ci
Pop-Location
```

The presentation launcher stops if the environment or key model files are missing. Do not run training or data-generation commands on the presentation checkout.

## Start ReviewRisk

From the project root:

```powershell
.\scripts\start-demo.ps1
```

At the hidden prompt, enter a temporary demonstration admin password and remember it for this session. The password is hashed with the existing PBKDF2 helper; it is not written to a script or log. The launcher checks Python/Node, runs a real SVM+TF-IDF startup inference, checks ports, starts a single-worker FastAPI backend and Vite on `127.0.0.1`, waits for their HTTP readiness, verifies the health response and opens the browser.

Open **http://127.0.0.1:8080**. Backend health is **http://127.0.0.1:8000/health**; API docs are **http://127.0.0.1:8000/docs**. Use `demo-admin` plus the password entered at launch for admin login.

Expected health fields: `status: ok`, `classifier: tfidf_linear_svm_calibrated`, `classifier_available: true`.

Alternative unused ports:

```powershell
.\scripts\start-demo.ps1 -BackendPort 8001 -FrontendPort 8081
```

The script aligns API URL and CORS origins with those selected ports. If a requested port is occupied, it prints the listener PID and process name and exits without stopping anything. Only choose alternate ports after inspecting the identified process.

## 10-minute demonstration sequence

1. **0:00–1:00, landing:** identify the project and open the Review page.
2. **1:00–3:00, individual review:** submit a review. Point out corpus label (CG/OR), Likely Genuine/Suspicious/Likely Fake decision, risk and confidence separately, and independent sentiment.
3. **3:00–4:00, explanation:** show separate heuristic observations and the SVM term directions. Explain that signed raw margins are averaged across calibration folds; they are not probabilities or proof of deception.
4. **4:00–5:00, CSV:** upload `data/demo/presentation_reviews.csv`. Show three row results, Positive/Negative/Neutral sentiment, aggregates, then download the detailed CSV.
5. **5:00–7:00, admin:** log in using `demo-admin`; show dashboard charts and summary, then open review history.
6. **7:00–8:30, history:** demonstrate search/category/sentiment filters and pagination, and export history CSV.
7. **8:30–9:15, authentication:** log out and show that protected pages require login.
8. **9:15–10:00, limitations:** state CG/OR corpus meanings, Neutral sentiment F1 0.0649, pending Ott evaluation, and single-process prototype admin controls.

## Synthetic CSV sample

`data/demo/presentation_reviews.csv` contains three authored synthetic examples. They were sent through the actual FastAPI CSV endpoint during this preparation. Observed row results in that run were:

| Review type | Authenticity display | Sentiment | Corpus class |
|---|---|---|---|
| Enthusiastic positive example | Likely Genuine | Positive | OR |
| Strong negative example | Likely Genuine | Negative | OR |
| Factual neutral example | Likely Genuine | Neutral | OR |

These are one actual inference run, not curated guarantees. Model results can differ if model artifacts or preprocessing change. Sentiment is independent of authenticity.

## Health and manual checks

```powershell
Invoke-RestMethod 'http://127.0.0.1:8000/health'
Invoke-WebRequest 'http://127.0.0.1:8080/' -UseBasicParsing
```

Confirm the web page renders, submit one individual review, upload the sample CSV, log in, visit dashboard/history, export, log out, then verify a protected history API/page is unauthorized after logout. The demo database is stored beneath `.demo-runtime` and persists between app restarts for inspection; each launcher run creates a new timestamped DB.

## Stop and recovery

Stop only the processes recorded by the launcher:

```powershell
.\scripts\stop-demo.ps1
```

The stop script verifies the recorded PID, executable path, and process start time before stopping only the two processes launched by this demo session. It does not force-kill a process and does not delete the temporary database or logs. If a previous process state file is stale, the launcher archives it with a timestamp; it never stops an unrecognized process. Logs, databases, and process state are under `.demo-runtime` (ignored by Git).

If the launcher reports an occupied port, inspect that PID in Task Manager or with:

```powershell
Get-NetTCPConnection -State Listen -LocalPort 8000,8080 | Select-Object LocalAddress,LocalPort,OwningProcess
Get-Process -Id <PID> | Select-Object Id,ProcessName,Path
```

Use alternate ports only if the listener is unrelated. Do not kill unknown processes. If startup fails, read `.demo-runtime/backend.stderr.log` and `.demo-runtime/frontend.stderr.log`; inspect the process state file before using the stop script. If the UI appears blank, verify `/health`, confirm the API URL printed by launcher settings, and reload after both readiness checks succeed. For a schema/model failure, stop the demo processes and preserve the logs and temporary DB for diagnosis; do not delete or migrate the original database. The ignored `.env` and the committed project configuration should not be edited for a one-off demo.

## Known demonstration limitations

- Admin state and throttling are process-local; the launcher enforces a single worker.
- Authentication is a supervised demo prototype, not production-grade.
- Google Fonts were removed as a runtime dependency; system font fallbacks are used. Demo shop photos request Unsplash; if DNS/network access fails, a local icon/text fallback keeps the product cards usable. Phase 4 verified this fallback for all six cards, but the external requests still appear as browser-console errors and are not required for analysis workflows.
- Neutral sentiment F1 is 0.0649. Ott external evaluation remains pending.
- npm and Python advisories remain documented in the final completion report; the presentation launcher is loopback-only and does not expose the API publicly.
