# ReviewRisk Phase 5 Portability and Release Audit

**Audit date:** 16 December 2026
**Scope:** current local checkout, dependency manifests, local Git LFS objects, launcher/database setup, external runtime resources, and second-laptop readiness.
**Verdict:** **READY WITH PREPARATION for a supervised local academic demonstration; second-laptop setup is NOT VERIFIED; not production-ready.**

## Summary

| Area | Status | Evidence |
|---|---|---|
| Project identity and preservation | **PASS** | Existing checkout on `main`, HEAD `311f545b0832f50bfb4bb408681ca1f49920e1a1`; dirty frontend, documentation, presentation, and E2E work remains present. Nothing was staged, committed, pushed, reset, or discarded. |
| Local Git LFS payload | **PASS** | `git lfs fsck --objects` exited 0. All nine tracked LFS paths are full files, not pointer text; combined local payload is 441,739,246 bytes. |
| Remote Git/LFS availability | **NOT VERIFIED** | A later read-only `git ls-remote --symref origin HEAD refs/heads/*` exited 0 with no refs, while the cached GitHub page showed an older three-commit listing. A read-only LFS push dry run produced no output and was stopped after 45 seconds. No remote objects were uploaded. Resolve the remote-state discrepancy and verify LFS access before publishing. |
| Dependency install portability | **WARNING** | Python 3.12.13 and Node 22.23.1/npm 10.9.8 work on this workstation. `package-lock.json` is v3 and Vite 5.4.21 allows Node `^18 || >=20`; package.json declares no `engines`. The exact pinned Python environment has not been clean-installed on another machine. |
| Installed Python / pinned Python alignment | **WARNING** | Current `.venv` passes `pip check`, but Starlette, Transformers, and python-multipart differ from the exact pins in `backend/requirements.txt`. See the versions below. |
| npm vulnerability audit | **NOT VERIFIED** | `npm audit --json` exited 1 because `registry.npmjs.org` DNS returned `ENOTFOUND`; it produced no current advisory count. |
| Python vulnerability audit | **NOT VERIFIED** | `pip-audit` is absent from the current `.venv` and command path. It was not installed. `pip check` passed but is not a security audit. |
| Offline runtime | **PASS WITH COSMETIC LIMITATION** | Frontend, API, SVM/TF-IDF, VADER, SQLite, icons, and saved transformer files are local. Demo-shop photos use Unsplash and fall back locally after request failure. Initial clone/LFS/dependency setup still needs network or prepared caches. |
| Second Windows laptop | **NOT VERIFIED** | No clean laptop/environment was available. This guide is a preparation document, not proof of a successful second-machine install. |
| Academic demo | **READY WITH DISCLOSED LIMITATIONS** | Use `scripts/start-demo.ps1` and its fresh `.demo-runtime` database. Follow [SECOND_LAPTOP_SETUP_GUIDE.md](SECOND_LAPTOP_SETUP_GUIDE.md) and [DEMO_CHECKLIST.md](DEMO_CHECKLIST.md). |
| Production deployment | **NOT READY** | Admin state is process-local/prototype-grade; fresh dependency vulnerability scans and clean install verification are still missing. |

## Runtime and dependency portability

- `scripts/start-demo.ps1` enforces Python **3.12.x**, requires a project `.venv`, checks Node/npm presence, validates the serving SVM/vectorizer, performs a real inference, checks ports, and launches single-worker FastAPI plus Vite on loopback. `scripts/stop-demo.ps1` only stops verified processes recorded by the launcher.
- Python manifest pins include FastAPI 0.135.1, Starlette 1.3.1, PyTorch 2.10.0, Transformers 5.10.4, scikit-learn 1.8.0, SQLAlchemy 2.0.48, and python-multipart 0.0.31. The installed environment reported FastAPI 0.135.1, Starlette 0.52.1, PyTorch 2.10.0, Transformers 5.3.0, scikit-learn 1.8.0, SQLAlchemy 2.0.48, and python-multipart 0.0.22. The installed environment's `pip check` exited 0, but this does not prove the manifest pins install and run together.
- `frontend/package-lock.json` uses lockfile version 3. `npm ci` is the reproducible setup command; use Node 22.x/npm 10.x to match the verified workstation. Installed Vite 5.4.21 declares Node `^18.0.0 || >=20.0.0`.
- `backend/database.py` loads the root `.env` and initializes/updates SQLite schema at import time. The tracked `.env.example` points `REVIEWRISK_DB_PATH` at `./reviews.db`. Do not copy it unchanged for the demonstration. The launcher explicitly overrides both `REVIEWRISK_DB_PATH` and `REVIEWRISK_DATABASE_URL` to a fresh `.demo-runtime` database before importing the backend.
- The demo startup requires no rebuild or training. Use the saved SVM and vectorizer; DistilBERT is optional and loads local files only.

## Local Git LFS files

`git lfs fsck --objects` returned `Git LFS fsck OK`. The files checked locally were:

| File | Bytes | Local status |
|---|---:|---|
| `data/raw/fake_reviews_dataset.csv` | 15,324,616 | Full file |
| `data/splits/train.csv` | 10,964,108 | Full file |
| `data/splits/validation.csv` | 2,383,590 | Full file |
| `data/splits/test.csv` | 2,323,848 | Full file |
| `models/baselines/tfidf_linear_svm_calibrated.joblib` | 2,402,135 | Full file |
| `models/baselines/tfidf_vectorizer.joblib` | 3,960,100 | Full file |
| `models/baselines/tfidf_logistic_regression.joblib` | 800,879 | Full file |
| `models/baselines/random_forest_hashed_linguistic.joblib` | 135,747,410 | Full file |
| `models/fake_review_bert/model.safetensors` | 267,832,560 | Full file |

The local Git remote is the expected GitHub repository. The latest direct refs query returned no refs, but that conflicts with a cached GitHub page showing an older three-commit listing. LFS endpoint access is **NOT VERIFIED**: the read-only dry run did not complete, and no objects were uploaded.

## Security audit status

- `npm audit --json`: **exit 1**, failed before advisory data was returned because `registry.npmjs.org` resolved to `ENOTFOUND`. This is a network/tooling failure, not a clean audit and not a vulnerability count.
- `pip-audit`: **not run** because neither the command nor Python module is installed. No package was installed to enable it.
- `pip check`: **exit 0**, “No broken requirements found.” This only checks dependency consistency in the installed environment.
- The latest available package-level security triage is dated 14 December in [`ACADEMIC_RELEASE_AUDIT_2026-12-14.md`](ACADEMIC_RELEASE_AUDIT_2026-12-14.md). It recorded Vite 5.4.21 as affected by critical dev-server advisory **GHSA-p4f5-76q4-ffq7**; the documented loopback-only launcher mitigates its network-exposure precondition, but the installed version is unchanged and the mitigation is not a patched dependency. Historical Python scanning reported 268 advisory records across 12 packages without complete severity enrichment. Both the Python and other npm counts are historical, not fresh current findings. The `ENOTFOUND`/missing-tool messages are audit limitations, not informational vulnerability results. Do not claim zero vulnerabilities.

## Offline behavior

The local React/Vite and FastAPI services communicate over loopback. The selected Linear SVM, vectorizer, VADER lexicon package, SQLite storage, frontend icons, and saved model assets are local after installation. DistilBERT is configured with `local_files_only=True`. Google Fonts are not fetched at runtime.

Six optional demo-shop photos use Unsplash. The browser previously observed DNS failures for all six; a local icon/text fallback rendered for each card. Social preview metadata in `frontend/index.html` also points to an external Open Graph image, but that is not required by the running analysis interface.

## Remaining readiness work

1. On a network-enabled machine, verify `git lfs pull` against the remote and confirm the LFS files with `git lfs fsck --objects`.
2. Perform a clean Python 3.12 install from the pinned requirements and smoke-test startup, `/health`, one SVM prediction, and CSV analysis. Keep the original database isolated.
3. Rerun `npm audit` and a Python audit such as `pip-audit` when registry access is available. Review findings before any dependency changes.
4. Follow the second-laptop guide and complete the demo checklist on the actual presentation laptop.
5. Disclose the established research limits: corpus labels are not proof of fraud/truth, Suspicious is uncertainty-based, Neutral sentiment F1 is 0.0649, DistilBERT is weaker than the serving SVM, Ott evaluation is pending, and admin auth is a prototype.

**Final decision:** the project is prepared for a supervised academic demonstration after the target laptop has the full LFS payload and dependencies installed. A second-laptop test was not performed. Public/production deployment is not recommended.
