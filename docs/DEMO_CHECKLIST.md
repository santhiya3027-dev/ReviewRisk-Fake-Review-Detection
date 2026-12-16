# ReviewRisk Supervised Demonstration Checklist

Use only synthetic reviews and a temporary SQLite database. Allow about 10–15 minutes. Do not use the repository's reviews.db or real customer data.

## Before the panel

- [ ] Confirm Python 3.12, Node.js/npm, local model files, and frontend dependencies are available.
- [ ] If this is a fresh clone, run `git lfs fsck --objects` and confirm the SVM/vectorizer are full files, not Git LFS pointers.
- [ ] Start the application using the PowerShell steps in README.md or user_manual.md. Set REVIEWRISK_DB_PATH to a new file under $env:TEMP.
- [ ] Configure REVIEWRISK_CLASSIFIER=tfidf_linear_svm_calibrated.
- [ ] Configure a temporary admin username and create a password hash using backend.hash_admin_password. Do not paste the plaintext password into source files.
- [ ] Check http://127.0.0.1:8000/health. Confirm classifier availability.
- [ ] Open http://localhost:8080 and clear browser console/network logs before recording demo evidence.
- [ ] Keep the admin password, access token, local .env, and any private review text out of screenshots.

## Walkthrough

### A. Landing and navigation

- [ ] Show the landing page and open Detect, CSV Analyzer, Demo Shop, and Admin through the navigation.
- [ ] Capture desktop view at 1366×900.
- [ ] At approximately 390px width, open/close the mobile navigation and check that content is usable without horizontal clipping.

### B. Individual review analysis

Open /detect. Submit one review at a time and show the authenticity class, probability outputs, risk score, confidence, sentiment, explanation, and label interpretation.

Synthetic inputs verified with the serving SVM:

- Likely Genuine example: The item arrived exactly as described. The package was intact, it fits correctly, and I have used it several times with no problems.
- Suspicious example: I bought this after reading the specifications. It arrived on Tuesday. The color is slightly darker than the picture, but the size is correct.
- Likely Fake example: I received the package yesterday. The box was undamaged. I have not tried the product yet.

These examples demonstrate application behavior only; they are not accuracy evidence or universal definitions of fraud/authenticity.

- [ ] Submit the three examples and show Likely Genuine, Suspicious, and Likely Fake outputs. Explain that Suspicious is uncertainty-based, not a third training label.
- [ ] Submit the empty form and show its validation message.
- [ ] Demonstrate Positive with “Excellent, wonderful product! I love it.”
- [ ] Demonstrate Negative with “Terrible, awful product. I hate it.”
- [ ] Demonstrate Neutral with “The package arrived on Tuesday.”
- [ ] Explain that sentiment is independent of authenticity and that Neutral F1 is only 0.0649 against weak rating-derived labels.
- [ ] Point out that risk is P(CG) × 100, while confidence is max(P(CG), P(OR)) × 100.

### C. CSV analysis

Create a small UTF-8 file named demo_reviews.csv:

    text,category
    "The battery lasted about six hours during my trip. Charging takes a while, and the buttons are easy to use.",Electronics
    "The book arrived in good condition with no damage to the cover.",Books

- [ ] Upload it at /csv-analyzer and show the batch ID, row counts, authenticity/sentiment aggregates and row-level report.
- [ ] Download the detailed result CSV and show that it contains one result for each input row.
- [ ] Show a CSV with only a review column and explain the missing text/text_ validation.
- [ ] Show a blank text cell if time permits.
- [ ] Mention upload limits: 10 MB, 5,000 rows, and 10,000 characters per review.

### D. Admin, dashboard, history

- [ ] Visit /admin/dashboard in a clean session; show redirect to admin login.
- [ ] Sign in with the temporary credential. Do not expose the bearer token in recorded evidence.
- [ ] Show dashboard aggregates and charts. Explain that counts reflect the temporary SQLite file.
- [ ] Open Review Logs, search for battery, filter by category and sentiment, and clear filters.
- [ ] If more than 50 rows exist, use Load older analyses to demonstrate pagination.
- [ ] Export the history CSV and confirm the file downloads.
- [ ] At mobile width, show the dashboard with its drawer closed and the main content/chart fitting the viewport.
- [ ] At mobile width, open and close the admin drawer; show its overlay and confirm navigation closes it without horizontal overflow.

### E. Close and preserve

- [ ] Explain that Salminen CG means Computer Generated and OR means Original Review; neither proves fraud nor truth.
- [ ] State that Ott external evaluation is still pending and its labels have not been merged with Salminen.
- [ ] State that admin security is a demonstration prototype, not production authentication.
- [ ] Stop the demo processes with `scripts/stop-demo.ps1` so only launcher-owned servers are stopped.
- [ ] Keep or securely remove the temporary database according to project policy; do not delete or reset the repository database as part of the demo.

## Evidence to retain for submission

- Screenshot of landing page and mobile navigation.
- Screenshots of the three authenticity outputs and a sentiment output.
- Screenshot of batch result and an exported batch CSV.
- Screenshot of dashboard charts and history filters/pagination.
- Playwright HTML report for standard runs at `frontend/playwright-report/index.html` and per-scenario artifacts in `frontend/test-results/`. The latest Phase 4 real-Chrome screenshots and diagnostics are in `.demo-runtime/phase4-e2e-94623b917f084cd391901f2f263f90b3/`; see `docs/TESTING_REPORT.md`.
- Redacted test summary. Do not include passwords, bearer tokens, private review text, or the local .env file.
