# ReviewRisk second-laptop setup guide

Use this guide to prepare the existing ReviewRisk checkout on a Windows laptop. It does not require model training or a frontend rebuild. **A clean second-laptop setup has not been tested**, and the exact pinned Python dependency installation still needs verification.

## 1. Required software

| Software | Requirement / evidence |
|---|---|
| Windows | Windows PowerShell 5.1 or later; the scripts use Windows process and `netstat` commands. |
| Git | Git for Windows, with Git LFS installed. |
| Python | 64-bit Python **3.12** and the Windows `py` launcher. `scripts/start-demo.ps1` explicitly requires Python 3.12. |
| Node.js/npm | Node 22.23.1 and npm 10.9.8 were used in the latest local checks. The manifest has no `engines` field; installed Vite 5.4.21 declares Node `^18.0.0 || >=20.0.0`. For a demo, use Node 22.x/npm 10.x to match the checked environment. |
| Disk and network | Git LFS payload is about 442 MB before Python packages, npm packages, and caches. Internet access is needed for clone/LFS retrieval and dependency installation unless the laptop has prepared local caches. |

Playwright and a Playwright browser are only needed to run E2E tests; they are not needed to run the application.

## 2. Clone and retrieve Git LFS files

Do this while connected to a network that can reach GitHub:

```powershell
git lfs install
git clone https://github.com/santhiya3027-dev/ReviewRisk-Fake-Review-Detection.git ReviewRisk
Set-Location .\ReviewRisk
git lfs pull
git lfs fsck --objects
git lfs ls-files
```

Do not use GitHub's source ZIP as the submission copy; ZIP downloads can contain LFS pointers in place of binary data. `git lfs fsck --objects` checks that downloaded local files match their LFS object identifiers. The current local checkout passed that check. During release preparation, a direct `git ls-remote` query returned no refs, while a cached GitHub web view showed an older three-commit listing; a read-only LFS push dry run did not complete. Verify the live GitHub repository state and LFS access before relying on a fresh clone.

The local checkout has these LFS files and byte sizes. They are full files, not pointer text:

| File | Bytes |
|---|---:|
| `data/raw/fake_reviews_dataset.csv` | 15,324,616 |
| `data/splits/train.csv` | 10,964,108 |
| `data/splits/validation.csv` | 2,383,590 |
| `data/splits/test.csv` | 2,323,848 |
| `models/baselines/tfidf_linear_svm_calibrated.joblib` | 2,402,135 |
| `models/baselines/tfidf_vectorizer.joblib` | 3,960,100 |
| `models/baselines/tfidf_logistic_regression.joblib` | 800,879 |
| `models/baselines/random_forest_hashed_linguistic.joblib` | 135,747,410 |
| `models/fake_review_bert/model.safetensors` | 267,832,560 |

The standard demo serves the saved Linear SVM and TF-IDF vectorizer. DistilBERT is an optional saved alternate; it is not downloaded at runtime. Fetch the complete LFS set to preserve the academic project, even if the default demo does not use every artifact.

## 3. Create the Python environment

From the project root:

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
.\.venv\Scripts\python.exe -m pip install -r backend\requirements-dev.txt
.\.venv\Scripts\python.exe -m pip check
```

`requirements-dev.txt` includes the runtime requirements and pytest. The pinned environment includes PyTorch and Transformers, so installation can be large. Training is not part of startup. Do not copy `.venv` from another computer.

The existing audited laptop's `.venv` does **not** match all manifest pins: installed Starlette was 0.52.1 versus pinned 1.3.1, Transformers was 5.3.0 versus pinned 5.10.4, and python-multipart was 0.0.22 versus pinned 0.0.31. Its `pip check` passed, but that does not test a clean install from the pinned files. If installation or startup fails on the second laptop, preserve the error output and resolve compatibility before the presentation; do not silently change pins.

## 4. Install frontend dependencies

```powershell
Push-Location frontend
npm ci
Pop-Location
```

`package-lock.json` is lockfile version 3; `npm ci` installs from that lock without rewriting the manifest. A production build is not required for the local Vite demo.

## 5. Environment and database safety

No `.env` file is needed when using the demo launcher. The tracked `.env.example` contains `REVIEWRISK_DB_PATH=./reviews.db`; **do not copy it unchanged to `.env` for a demo**. `backend/database.py` loads `.env` and initializes the configured database when the backend imports. Without a separate path, this can target the repository's `reviews.db`.

Use `scripts/start-demo.ps1`. It sets `REVIEWRISK_DB_PATH` and `REVIEWRISK_DATABASE_URL` to a new timestamped SQLite file under the ignored `.demo-runtime` directory before starting FastAPI. It also sets the SVM classifier, loopback CORS/API values, a temporary username, and a password hash generated from the hidden password prompt. It restores the launching PowerShell's prior environment after startup. Do not point the demo at the repository database.

## 6. Start ReviewRisk

From the project root in PowerShell:

```powershell
.\scripts\start-demo.ps1
```

Enter a temporary password at the hidden prompt. The demo username is `demo-admin`. The launcher checks the Python version, Node availability, serving model/vectorizer, free ports, and a real SVM inference; it starts one FastAPI worker and Vite bound to loopback.

Open **http://127.0.0.1:8080**. Use that exact host because the launcher configures CORS for `127.0.0.1`. Check backend health at **http://127.0.0.1:8000/health** and API documentation at **http://127.0.0.1:8000/docs**.

## 7. Demonstrate admin, analytics, and history

1. Open **Admin** from the application navigation.
2. Sign in as `demo-admin` with the password entered at startup.
3. Show dashboard totals and charts populated from the current demo database.
4. Open Review Logs to show persisted analysis history, filters, pagination, and CSV export.
5. Log out and show that the protected pages require authentication.

The admin feature is a supervised demonstration prototype. Keep the app on loopback, use one worker, and do not use production credentials or expose it publicly.

## 8. Stop ReviewRisk

From the project root:

```powershell
.\scripts\stop-demo.ps1
```

The stop script checks the recorded process IDs, executable paths, and start times before stopping only the demo processes. It does not force-kill processes. Logs, process state, and the temporary database remain in `.demo-runtime`; the original `reviews.db` is not reset.

## 9. Offline behavior

After the full source checkout, LFS objects, Python environment, and npm packages are available locally, the backend, frontend, serving SVM, vectorizer, VADER sentiment, SQLite history, and bundled Lucide icons run locally. DistilBERT also loads local files with `local_files_only=True` if selected. There is no hosted prediction API in the demo flow, and Google Fonts were removed.

The Demo Shop requests six Unsplash images. If the network or DNS is unavailable, its local icon/text fallback keeps each card usable; the image requests still appear as browser resource errors. `frontend/index.html` also contains remote Open Graph/Twitter preview image metadata, which is for link previews rather than the analysis UI. Phase 4 observed DNS failures for all six product images.

For a completely offline demonstration, prepare the machine online first so that Git LFS and all dependencies are present. Runtime is local after that; decorative shop photographs are the remaining remote resource.

## 10. Troubleshooting

| Symptom | Check / action |
|---|---|
| Model file is tiny or startup reports a missing model | Run `git lfs pull` and `git lfs fsck --objects`; verify the SVM and vectorizer files listed above are full files. |
| `git clone`, `git lfs pull`, `npm ci`, or `pip install` cannot connect | Complete setup while online or use approved local package/LFS caches. The current audit environment could not resolve GitHub or npm registry hosts. |
| Python version rejected | Confirm `.venv\Scripts\python.exe --version` is Python 3.12.x and recreate `.venv` with `py -3.12` if needed. |
| Missing Python or frontend package | Re-run the corresponding pinned requirements command or `npm ci`; retain the complete error output. Do not copy environments from another PC. |
| Port 8000 or 8080 is occupied | The launcher reports the PID and exits without stopping it. Inspect that process, then use free ports with `-BackendPort` and `-FrontendPort` if needed. |
| Frontend opens but API calls fail | Open `127.0.0.1:8080` (not `localhost`) and check `127.0.0.1:8000/health`; review `.demo-runtime/backend.stderr.log` and `frontend.stderr.log`. |
| Admin login fails | Use `demo-admin` and the exact password entered for that launcher run. Restarting the demo creates a new password and database. |
| Demo Shop images are absent | This is an optional external-image limitation. The local fallback should remain visible; review analysis does not depend on the photos. |
| Stop script finds no state or refuses a PID | Do not terminate an unknown process. Inspect `.demo-runtime/demo-processes.json` and verify process ownership before taking action. |

## Verification boundary

This guide is based on the current project files and checks on the existing workstation. A clean install, LFS retrieval, or demonstration on another Windows laptop has **not** been performed. Use the separate [demo checklist](DEMO_CHECKLIST.md) for the final presentation walkthrough.
