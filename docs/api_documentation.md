# API documentation

Base URL in development: `http://127.0.0.1:8000`.

Start the API from the project root with
`.\.venv\Scripts\python.exe -m uvicorn backend.main:app`. Start the React
client in a second terminal with `cd frontend` and `npm run dev` (Vite defaults
to `http://localhost:8080`).

## `POST /detect-review`

Preferred JSON request:

```json
{"review":"The product arrived on time and works well.","category":"Electronics"}
```

The former query-string form remains supported. Text must be nonblank and at
most 10,000 characters; category is at most 100 characters. Response contains
the legacy `prediction`, `fake_probability`, and `genuine_probability` fields
plus `dataset_label` (CG/OR), explicit meanings/probabilities, authenticity,
risk score, confidence percentage, independent sentiment, explanations, an
interpretation note, classifier identity and a SHA-256-derived model version.
`duplicate_similarity` is 1 for exact normalized text
found in stored history and 0 otherwise; this separate signal does not alter
classification. A model-load failure returns HTTP 503 without exposing
the local filesystem path.

## `POST /analyze-csv`

Multipart upload with a `.csv` file; required text column is `text` or `text_`.
An optional `category` column is retained. Limits: 10 MB, 5,000 rows, 10,000
characters per review. The JSON response includes a stable `batch_id`, counts,
and a result per row; each stored row links to the batch and classifier used.
Clients can export every result as a CSV report. Empty bytes or malformed CSV
returns 400; a header-only CSV returns 422 because it has no review rows.

## History and utility

- `POST /admin/login`: JSON `{"username":"…","password":"…"}`; returns an
  eight-hour bearer token when `REVIEWRISK_ADMIN_USERNAME` and a PBKDF2-SHA256
  `REVIEWRISK_ADMIN_PASSWORD_HASH` are configured. Generate a hash using
  `python -m backend.hash_admin_password` (hidden password prompt). Five failed
  attempts per client address in a rolling 60-second window return HTTP 429 and
  `Retry-After`.
- `POST /admin/logout`: requires the bearer token and revokes it in the active
  backend process. A subsequent protected request with that token returns 401.
- `GET /review-logs?limit=50&offset=0`: newest records, paginated (`limit` 1–200),
  with optional `search`, `dataset_label`, `category`, `authenticity`, `sentiment`,
  `start_date` and `end_date` filters. Dates use `YYYY-MM-DD`.
- `GET /batch-history?limit=50&offset=0`: paginated CSV batches, row counts,
  creation time, classifier identity and model version.
- `GET /analytics/summary`: aggregates across all stored records, average risk,
  sentiment/authenticity distributions, risk buckets and 30-day daily trends.
- `GET /model-comparison`: saved held-out metrics for the three baselines and
  DistilBERT; requires admin authentication and does not run inference.
- `GET /fake-review-categories`: historical computer-generated counts by category.
- `GET /health`: application status, selected classifier availability, and whether
  the DistilBERT weights exist (does not load the model).
- `GET /`: service name and label mapping.

Input and database errors return 4xx/5xx status codes with concise messages.
History and aggregate routes require the bearer token. This prototype has one
environment-configured admin credential. Tokens expire after eight hours and
logout revokes the active token, but token and rate-limit state are process-local
and are not shared across workers or restarts. It does not provide multi-user
roles or a production identity provider.
