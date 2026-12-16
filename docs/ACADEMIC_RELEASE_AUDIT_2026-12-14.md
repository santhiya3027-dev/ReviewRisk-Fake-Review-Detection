# ReviewRisk Academic Release Audit

**Updated:** 14 December 2026
**Scope:** Existing checkout, current manifests and lockfiles, saved ML artifacts, dataset/splits, test suites, Git state, and Windows setup.
**Decision:** **READY WITH MINOR FIXES** for a supervised localhost BE CSE demonstration; **not production-ready**.

This document is the source of truth for the **14 December security and portability review**. The Phase 4 verification dated 16 December is summarized in [`TESTING_REPORT.md`](TESTING_REPORT.md) and supersedes the test results below, but does not refresh the dependency scans. Older audit documents retain the figures observed at their own audit times and are snapshots, not current dependency or test summaries. No ML model was trained or replaced, and no dataset, split, or application database was changed. The original `reviews.db` still passes SQLite integrity checking and contains zero review rows.

## Phase 4 verification addendum (16 December 2026)

The fresh Phase 4 run passed 30 backend tests, 10 frontend tests, TypeScript, production build, and all 4 real Chrome E2E scenarios with exit code 0. ESLint passed with seven existing warnings. E2E used live local FastAPI/Vite, generated credentials, an isolated database, and installed Chrome 158.0.8127.108. The artifacts under `.demo-runtime/phase4-e2e-94623b917f084cd391901f2f263f90b3/` contain 14 screenshots and four diagnostics files. No npm or Python security scanner was run in Phase 4; the package-level details below remain bounded to their stated 14 December evidence and are not a fresh vulnerability count.

## Current test evidence

The active checks ran on 14 December 2026. Backend tests: **30 passed (exit 0)**; frontend tests: **10 passed (exit 0)**; TypeScript: **passed**; ESLint: **passed with 7 warnings**; production build: **passed**; Playwright: **4 passed (40.8 s, exit 0)** after the loopback Vite host fix; and `pip check`: **passed**. Current command details and E2E artifact paths are in [`TESTING_REPORT.md`](TESTING_REPORT.md). E2E and launcher smoke checks used generated/temporary credentials and SQLite files. A passing run does not certify a clean install from the declared Python pins; the existing `.venv` differs from several pins, as listed below.

## Dependency audit: findings and limits

### Why old audit totals conflict

The previous completion report recorded 10 npm findings (2 critical, 3 high, 5 moderate); an earlier audit recorded 19 (2 critical, 3 high, 14 moderate). Those are historical scanner outputs from differing lock states and must not be combined or presented as current. The lock now resolves React Router 6.30.6 rather than 6.30.1, and the unused direct Zod dependency was removed. A new `npm audit --json` request on 14 December could not reach `registry.npmjs.org` (`ENOTFOUND`, exit 1), so it returned no advisory data. The package-level triage below is a bounded review of previously identified advisories against the current lockfile, not a replacement for a fresh complete audit.

The project environment does not contain `pip-audit`. An offline `uvx` attempt could not inspect its managed interpreter because its cache path returned `Access is denied`. Earlier stored Python scanning reported 268 advisory records across 12 packages, but that output did not provide complete severity enrichment. Those counts are historical scan output, not a fresh audit of the current installed environment.

### npm findings in the current lockfile

The frontend uses the npm lockfile; Bun lock files present in the working tree are not project inputs and are ignored without deleting them.

| Package/version | Severity and advisory | Scope and code-path assessment | Patched release / action |
|---|---|---|---|
| `vite` 5.4.21 | **Critical**, GHSA-p4f5-76q4-ffq7 | Development server only; the advisory requires network exposure. Before this audit update, `frontend/vite.config.ts` explicitly bound to the IPv6 wildcard `::`, so plain `npm run dev` exposed the vulnerable server. The default is now restricted to `127.0.0.1`; launcher/E2E also bind loopback. Vite is not shipped in browser assets. | No fix on the Vite 5 line; first fixed in 6.4.6. The loopback configuration mitigates the network-exposure precondition for the documented local workflow; the vulnerable package version remains. Do not expose or override the host to a network interface. Plan a tested Vite 6 migration when registry access permits lock regeneration. |
| `vitest` 3.2.7 | Older completion report called this direct version “critical” using npm advisory ID 1193683, but the report did not retain its advisory JSON and that exact claim could not be revalidated offline. The upstream Vitest UI/Browser Mode critical issues reviewed here were patched by 3.2.5/3.2.6; this project uses Vitest with jsdom, not Vitest UI/Browser Mode. | Development test dependency only. The current browser E2E suite uses Playwright separately; no Vitest UI or Browser Mode server is configured. | Current 3.2.7 is newer than the listed fix versions for those specific advisories. Keep the old aggregate marked historical; a fresh registry-backed `npm audit` is required to determine all current Vitest findings. |
| `tinypool` 1.1.1 via `vitest` 3.2.7 | **High**, CVE-2026-104848 / GHSA-5gmw-xhrv-c9v3 (fixed 2.1.1); **Critical**, CVE-2026-104849 / GHSA-85c8-ppgw-ccpr (fixed 2.1.2) | Test-worker dependency, not a production browser dependency. The current Vitest lock resolves Tinypool 1.x; the second issue requires inherited prototype pollution plus a worker-run options path. | Upgrade the Vitest family only after a compatible release can resolve Tinypool 2.x and all frontend/E2E regressions pass. No lock update was possible offline. |
| `@vitest/mocker` 3.2.7 | **Moderate**, CVE-2026-84373 / GHSA-82fw-gwwq-j7x9 and CVE-2026-112949 / GHSA-qxg6-89mg-rqv8 | Test/dev-server plugin only; not shipped in production. Risk requires access to the development server's mock-registration WebSocket. | Fixed in 4.1.11 and 4.1.12 respectively. Resolve with the Vitest family upgrade, not an isolated transitive override. |
| `esbuild` 0.21.5 (Vite dependency) | **Moderate**, GHSA-67mh-4wv8-2f99 | Development server CORS behavior; not a production browser dependency. Loopback binding limits exposure during the documented demo. | Fixed in 0.25.0. A compatible Vite upgrade should refresh its esbuild dependency; validate the resolved tree after install. |
| Nested `postcss-selector-parser` 6.0.10 under `@tailwindcss/typography` 0.5.20 | **Moderate**, CVE-2026-104844 / GHSA-rj75-hqrm-r3gf | Build-time CSS parsing, not request-time application code. The root lock also contains parser 6.1.6, but the typography package retains the vulnerable nested 6.0.10 copy. | Fixed in 6.1.5. A narrowly scoped override is a candidate; it was not applied because the offline environment could not regenerate/install and verify the resulting lock. |
| `zod` 3.25.76 | **High**, CVE-2023-54404 / GHSA-mrhx-c7xc-m3w5 | Was a direct dependency but no frontend source imports it. | No patched 3.x release; patched in 4.6.6. **Resolved by removing the unused direct dependency from `package.json` and `package-lock.json`**. Regression tests are required and recorded below. |
| `react-router-dom` / `react-router` 6.30.6 | The old open-redirect advisory GHSA-jjmj-jmhj-qwj2 is fixed in 6.30.6. GHSA-wrjc-x8rr-h8h6 remains reported for `<7.18.0` (Moderate); GHSA-337j-9hxr-rhxg is SSR/manual hydration-specific and does not apply to this Declarative Mode SPA. | Runtime dependency. The application uses client-side `BrowserRouter` and static route targets; it does not use SSR, Framework Mode, RSC, or caller-supplied redirect paths. The remaining open-redirect advisory is limited to untrusted paths passed to navigation helpers, which were not found in reviewed app routes, but the dependency remains in the runtime graph. | The listed fix for GHSA-wrjc is 7.18.0. A major Router v7 migration requires route/API regression testing; no upgrade was made. |

The current installed `node_modules` still contains an **extraneous** `zod@3.25.76` from an earlier install, reported by `npm ls`; it is absent from the current `package.json` and `package-lock.json` and has no source import. A clean `npm ci` will rebuild `node_modules` from the lockfile, but that clean install was not run here. Other advisories may exist because a current complete npm audit could not be retrieved. No zero-vulnerability claim is made.

### Python findings from the stored manifest scan

The versions below are the exact pins in `backend/requirements.txt` before the two unused requirements removed in this update. The former scan's package-level record counts are included only where available; several advisories need a fresh severity-enriched scan before claiming the full issue set.

| Package/version | Advisory / severity | Use and reachability | First patch / disposition |
|---|---|---|---|
| `accelerate` 1.13.0 | CVE-2026-69112 / GHSA-4j2p-28q2-5m79, **High** | Optional Hugging Face training/checkpoint utility. Affected code is sharded checkpoint `weight_map` loading; the ReviewRisk serving path loads the saved local DistilBERT safetensors and does not call the affected dispatch loader. | The advisory's affected boundary includes versions through 1.14.0; the earlier scan did not establish a fixed release. Do not feed untrusted sharded checkpoint indexes to the affected APIs. |
| `aiohttp` 3.13.3 | Stored scan reported 41 unique advisory IDs; severity and full IDs were not retained in the report. | Dependency/optional HTTP path for the Hugging Face/data stack; no FastAPI endpoint calls aiohttp directly. | Prior scan listed fixes across 3.13.4–3.14.4, but the complete per-advisory package ranges need a fresh scan. |
| `multidict` 6.7.1 | CVE-2026-104874 / GHSA-54p9-h82j-f925, **Medium** | aiohttp transitive dependency. Memory growth requires specific items-view union/subtraction operations with attacker-controlled operands; no such operation exists in ReviewRisk API code. | Fixed in 6.9.1. Check aiohttp's supported range before updating. |
| `datasets` 4.7.0 | CVE-2026-66007 / GHSA-379c-qx7v-6h59, severity metadata is CVSS v4 only | Used by `ml/train_bert_model.py`; the flaw is in folder-based dataset builders using unvalidated `file_name` metadata. The current script builds a Dataset from prepared local rows and does not use the vulnerable folder-builder path. | Fixed in 5.0.1; major-version update requires training-script compatibility review. |
| `fsspec` 2026.2.0 | CVE-2026-104851 / GHSA-27vj-qcqg-25rc, **High** | Transitive data/Hugging Face filesystem dependency. RCE requires opening attacker-controlled Kerchunk/reference JSON; ReviewRisk inference reads local model files and local CSVs and does not open reference files. | Fixed in 2026.6.0. Check `datasets`/Hub bounds and regression-test local loading before upgrading. |
| `Django` 5.2.7 | Prior scan listed 40 advisory IDs, with a 5.2.x patch boundary through 5.2.20; no Django import/reference exists in project source. | Unused direct requirement. | **Removed from `backend/requirements.txt`**. It remains installed in the existing `.venv`; no package was uninstalled from that environment. |
| `filelock` 3.25.1 | Prior scan listed 36 advisory IDs, with candidate fixes in 4.x; severity enrichment was incomplete. | Hugging Face cache/locking dependency. Local inference points at repository artifacts and does not fetch remote weights; training/download tooling may use the cache path. | A 4.x update may cross the declared ranges of consumers. Defer until fresh audit and dependency metadata review. |
| `Pillow` 12.1.1 | Prior scan listed 60 advisory IDs; its report listed fixes from 12.2.0 through 13.0.0 without retaining per-ID severity details. | Matplotlib/plotting support; no review-upload image-processing endpoint. | Verify individual current advisories and Matplotlib compatibility before upgrading. |
| `Pygments` 2.19.2 | CVE-2026-4539 / GHSA-5239-wwwm-4pmq, **Low** | CLI/rendering dependency, not the review-analysis request path. | Fixed in 2.20.0. |
| `setuptools` 82.0.1 | PYSEC-2026-3447 / CVE-2026-59890, **Medium**, fixed 83.0.0; GHSA-xmj3-9gf7-h52w, **Low**, fixed 84.1.0 | Build/install tooling; the second issue requires attacker-controlled wheel metadata through a legacy install path. | Candidate update to 84.1.0. No change until Python install/build checks can run against the exact pin. |
| `sqlparse` 0.5.3 | Prior scan listed six advisory IDs; it is not imported by project code. | Unused direct requirement associated with the unused Django package. | **Removed from `backend/requirements.txt`**; remains in the existing `.venv`. |
| `torch` 2.10.0 | CVE-2026-4538 / PYSEC-2026-139, **High**, local PT2 loading issue; no fixed version was listed in that advisory. | Project serving loads model weights as safetensors and does not use the PT2 loading handler. Do not accept untrusted PT2 checkpoint files. | No safe fix established. Keep the existing model stack and avoid risky deserialization paths. |
| `transformers` 5.3.0 installed (5.10.4 pinned) | No Transformers advisory was itemized in the stored 12-package scan; the current scanner was unavailable, so this is **unverified**, not a clean result. | DistilBERT is an optional local inference path. `ml/predict.py` loads the repository tokenizer/model with `local_files_only=True`; it does not request remote model code. The existing local model load/inference test passed. | Do not make an unreviewed Transformers upgrade. Resolve the installed/pinned mismatch in a clean environment and run model-load/inference regression; obtain a fresh audit before closing security review. |

The earlier report also attributed PYSEC-2025-194/CVE-2025-3000 to Torch 2.10.0. The upstream record marks 2.6.0 as the last affected version for that `torch.jit.script` issue; 2.10.0 is outside that affected range. Do not count it as a current Torch 2.10 finding. Package-specific sources checked include [Vite GHSA-p4f5-76q4-ffq7](https://github.com/vitejs/vite/security/advisories/GHSA-p4f5-76q4-ffq7), [Tinypool GHSA-5gmw-xhrv-c9v3](https://github.com/tinylibs/tinypool/security/advisories/GHSA-5gmw-xhrv-c9v3), [Tinypool GHSA-85c8-ppgw-ccpr](https://github.com/advisories/GHSA-85c8-ppgw-ccpr), [Vitest GHSA-5xrq-8626-4rwp](https://github.com/advisories/GHSA-5xrq-8626-4rwp), [React Router GHSA-wrjc-x8rr-h8h6](https://github.com/remix-run/react-router/security/advisories/GHSA-wrjc-x8rr-h8h6), [fsspec CVE-2026-104851](https://github.com/advisories/GHSA-27vj-qcqg-25rc), and [multidict CVE-2026-104874](https://github.com/advisories/GHSA-54p9-h82j-f925). These links do not make this incomplete scan current or exhaustive.

### Environment and manifest mismatch

`pip check` passed in the existing environment, but it does not compare installed versions to exact pins in `requirements.txt`. Several security-selected pins were not installed in that `.venv` during this audit:

| Package | Required pin | Existing `.venv` |
|---|---:|---:|
| python-multipart | 0.0.31 | 0.0.22 |
| Starlette | 1.3.1 | 0.52.1 |
| Transformers | 5.10.4 | 5.3.0 |
| AnyIO | 4.14.2 | 4.12.1 |
| Certifi | 2026.10.19 | 2026.2.25 |
| idna | 3.15 | 3.11 |
| Requests | 2.33.0 | 2.32.5 |
| urllib3 | 2.8.0 | 2.6.3 |

The active regression tests and recorded model smoke tests therefore demonstrate the current existing environment, not a clean install of every newly pinned version. Do not tell another-laptop users that clean installation is fully verified until an isolated Python 3.12 environment has been installed from the edited requirements and passes the full regression.

## ML reliability and evaluation review

- Label mapping remains Salminen **CG = 0 (Computer Generated)** and **OR = 1 (Original Review)**. They are corpus categories, not universal fraud/authenticity ground truth. Suspicious is a validation-derived uncertainty/abstention state, not a training label.
- Saved split counts are 28,282 train / 6,061 validation / 6,062 test. Existing split construction uses normalized duplicate removal and near-duplicate group assignment; the stored audit reported zero normalized-text or group overlap across splits. Vectorizer fitting and model selection are train/validation-only; the held-out test is reporting-only. No split was regenerated or modified for this audit.
- Saved test results: Linear SVM accuracy/macro-F1 0.9452/0.9452; Logistic Regression 0.9302/0.9302; Random Forest 0.8451/0.8451; DistilBERT 0.5836 accuracy and 0.5027 macro-F1. The DistilBERT confusion matrix shows 2,487 of 3,033 true OR rows predicted CG at the conventional threshold. This documents the limitation; it does not diagnose a single cause. No model was retrained.
- VADER is evaluated against rating-derived weak labels, not human sentiment annotations. Stored Neutral F1 is **0.0649** (support 547); do not tune on the held-out test set or claim Neutral reliability.
- Ott external evaluation remains pending. Keep its truthful/deceptive hotel labels separate from Salminen unless a written label-harmonization procedure is approved.

## Cross-laptop and Git readiness

- The README now requires Git LFS and `git lfs pull` after clone. The `.gitattributes` file tracks CSV/model artifacts; a normal source ZIP may contain pointer files. The local LFS integrity check passed previously, but live remote LFS retrieval was not verified in this audit.
- The required Windows setup is Python 3.12, Git LFS, Node.js/npm, then the documented requirements and `npm ci`. Do not copy `.venv` across computers.
- `scripts/start-demo.ps1` checks the SVM/vectorizer, ports, Python version, and `/health`, then binds FastAPI/Vite to loopback and uses a fresh ignored demo DB. A live smoke test on 14 December confirmed saved SVM inference, backend health, frontend HTTP 200, and caller environment restoration. `scripts/stop-demo.ps1` stopped only recorded processes using PID, executable path, and process start time; `netstat` confirmed ports 18000/18080 closed and the state record removed. This tests the current machine, not a fresh install on another laptop.
- A shutdown timestamp parsing defect in `scripts/stop-demo.ps1` was fixed: JSON ISO timestamps are retained as `DateTime` when PowerShell has parsed them, with invariant round-trip parsing as a string fallback. The prior Vite wildcard host was restricted to `127.0.0.1` to mitigate the critical development-server advisory without a risky package-major upgrade. Both PowerShell scripts parse and the combined live start/stop smoke command exited 0.
- Three pre-existing untracked files were inspected and retained: `frontend/bun.lock` and `frontend/bun.lockb` are alternate Bun lockfiles, not used by this npm-managed frontend; `objects.txt` is empty and unreferenced. Exact `.gitignore` rules now ignore these files. They were not deleted or staged.
- The current `HEAD`/`origin/main` refs both resolve to `17fc62daaa10e083e518b7d5c2e38cf06cd92268`. The current E2E runner generates a random username/password and temporary DB at runtime; the E2E runtime module only reads those variables. `.env` is absent and `.env.example` has an empty admin hash placeholder. No fixed E2E password was found in the current tracked code scan. A full historical Git secret scan was not performed, so this is not a claim that all Git history is secret-free.
- Git history and remote configuration were preserved. No push or rewrite was performed.

## Remaining release actions

1. Run a fresh `npm audit` and `pip-audit` from a network-enabled environment using the exact checked-in manifests; record the full advisory JSON and affected paths.
2. Plan and validate the Vite/Vitest major updates and scoped parser override; do not expose dev servers beyond loopback.
3. Create an isolated Windows Python 3.12 environment from the declared pins and rerun backend tests, model loading, inference, health, CSV, and DB checks.
4. Verify Git LFS files with a clean clone/cache on a second machine.

**Production:** not ready.
**Academic demonstration:** ready with disclosed limitations and the supervised localhost launcher.
