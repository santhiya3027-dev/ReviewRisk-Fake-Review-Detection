# ReviewRisk User Manual

This guide describes the local Windows demonstration workflow. Use synthetic examples and a temporary database so the repository's reviews.db and any real review history are not used.

## 1. Requirements and installation

Use Windows PowerShell, Git for Windows with Git LFS, Python 3.12, and
Node.js/npm. Install Git LFS before cloning. From PowerShell:

    git lfs install
    git clone https://github.com/santhiya3027-dev/ReviewRisk-Fake-Review-Detection.git ReviewRisk
    Set-Location .\ReviewRisk
    git lfs pull
    git lfs ls-files

Do not use GitHub's source ZIP for setup: large model/data paths may be
Git LFS pointer files. If the repository is already cloned, run `git lfs pull`
from its root. The full DistilBERT weights should be approximately 268 MB.
Then install the Python and frontend dependencies:

    py -3.12 -m venv .venv
    .\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
    .\.venv\Scripts\python.exe -m pip install -r backend\requirements-dev.txt
    cd frontend
    npm ci
    cd ..

The application expects local model artifacts in models/. The standard demo uses the saved calibrated Linear SVM. It does not download model weights at runtime.

## 2. Start the application safely

In PowerShell terminal 1, from the project root, choose a fresh temporary SQLite file, select the serving SVM, and configure an admin password for this session:

    $env:REVIEWRISK_DB_PATH = Join-Path $env:TEMP ("reviewrisk-demo-" + (Get-Date -Format "yyyyMMdd-HHmmss") + ".sqlite")
    $env:REVIEWRISK_CLASSIFIER = "tfidf_linear_svm_calibrated"
    $env:REVIEWRISK_CORS_ORIGINS = "http://localhost:8080,http://127.0.0.1:8080"
    $env:REVIEWRISK_ADMIN_USERNAME = "demo-admin"
    $hash = .\.venv\Scripts\python.exe -m backend.hash_admin_password
    $env:REVIEWRISK_ADMIN_PASSWORD_HASH = $hash.Trim()
    .\.venv\Scripts\python.exe -m uvicorn backend.main:app --host 127.0.0.1 --port 8000

The password hash command prompts for the password. Keep the password private and temporary. Leave FastAPI running.

In terminal 2:

    cd C:\path\to\ReviewRisk\frontend
    $env:VITE_API_BASE_URL = "http://127.0.0.1:8000"
    npm run dev -- --host 127.0.0.1 --port 8080

Open http://localhost:8080. Check http://127.0.0.1:8000/health; for this configuration it should report tfidf_linear_svm_calibrated and classifier availability. Stop each server with Ctrl+C. The temporary database remains under $env:TEMP; do not change the configured path to the repository reviews.db for the demonstration.

## 3. Analyze one review

1. Open Detect from the navigation or visit http://localhost:8080/detect.
2. Paste one review into the text box. The current screen submits the General category.
3. Select Analyze Review. A loading state appears while the API evaluates the text.
4. Read each result separately:
   - Dataset label: CG means Computer Generated, OR means Original Review in the Salminen training corpus.
   - Authenticity display: Likely Fake or Likely Genuine reflects the model's corpus-class estimate; Suspicious is an uncertainty/abstention result.
   - Risk score: calibrated probability of CG expressed as a percentage.
   - Confidence: larger of the CG and OR probabilities, as a percentage. It is not the same as risk.
   - Sentiment: independent VADER polarity category and score.
   - Explanations: visible linguistic observations and the uncertainty or label interpretation note.

CG is not proof that a person committed fraud; OR is not proof that a review is true. Do not use the result as the sole basis for a consequential decision. The model is validated on the Salminen product corpus, not all review domains.

Submitting an empty review displays a validation message. If the API is unavailable, the page displays a connection error. Editing the review clears the previous result.

## 4. Analyze a CSV batch

1. Open CSV Analyzer or http://localhost:8080/csv-analyzer.
2. Select a UTF-8 .csv file with a text or text_ column. A category column is optional; additional columns are not model features.
3. Respect the limits: 10 MB, 5,000 review rows, and 10,000 characters per review.
4. Wait for the batch ID and result counts. The results include row-level authenticity/sentiment output and aggregate charts.
5. Select Download detailed CSV report to save the analysis rows.

The API rejects blank review cells, malformed or empty files, missing text columns, overlong reviews, and oversized uploads. A CSV with only headers has no rows to analyze. Validation errors are shown in the page; the API uses 4xx responses for invalid input.

## 5. Dashboard and history

1. Open Admin and sign in with the temporary username/password configured before starting FastAPI.
2. The dashboard summarizes the stored temporary database and displays authenticity, sentiment, risk and daily-history charts.
3. Open Review Logs to search stored records. Use class, category, sentiment, and date filters; Load older analyses paginates beyond the newest 50 rows.
4. Use the CSV export control to download the displayed logs.

Analysis records are stored locally. The demo database persists across backend restarts while that file is retained. It is separate from the repository's original reviews.db only because the startup environment explicitly sets REVIEWRISK_DB_PATH to a new temporary path.

## 6. Label and sentiment limitations

Authenticity detection predicts the Salminen corpus's binary labels, with class mapping CG = 0, OR = 1. Suspicious is not a training label; for the baseline SVM it is produced from validation-calibrated split-conformal uncertainty. The documented SVM uncertainty interval is P(CG) 0.325475 through 0.674525.

Sentiment is separate from authenticity. VADER is a lexicon/rule-based analyzer, not a supervised sentiment classifier in this application. On the held-out Salminen test split, against rating-derived weak labels, sentiment accuracy is 0.7593, macro-F1 is 0.4206, and Neutral F1 is 0.0649. Treat Neutral output especially cautiously; star ratings do not always express the sentiment of the text.

The Ott hotel deceptive-opinion dataset has not been evaluated. Its truthful/deceptive labels are not interchangeable with Salminen CG/OR labels.

## 7. Admin and privacy cautions

Admin access uses one environment-configured account. Passwords are verified
against a PBKDF2-SHA256 hash; five failed attempts per client address in 60
seconds trigger HTTP 429 with `Retry-After`. Tokens expire after eight hours;
logout revokes the active token. Rate-limit and revocation state are process-
local, not shared across workers or restarts. The bearer token is held in
browser `sessionStorage`, where same-origin script injection could expose it.
There is no user/role system or production identity provider. Do not expose the
demo server publicly, and do not use production credentials or sensitive review
content.

See api_documentation.md for API request details and DEMO_CHECKLIST.md for the supervised walkthrough.
