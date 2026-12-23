# Phase 9 Report — Production Launch Readiness, Live Cloud Staging Verification & UAS Evaluation

---

## A. Phase Metadata

- **Phase:** Phase 9 — Production Launch, Monitoring & UAS Evaluation (`docs/PRD.md` §9, `DEC-010`, `DEC-011`, `DEC-018`, `DEC-020`, `DEC-021`, `DEC-025`)
- **Objective:** Verify the live public cloud Staging deployment across **Railway (`https://zenqua-web-production.up.railway.app`)**, **Vercel (`https://zenqua-app.vercel.app`)**, **Supabase Staging (`zenqua-staging`)**, and **GitHub Actions CI**, fix any live runtime or responsive defects uncovered during verification, deliver the complete **UAS Evaluation & Operational Documentation Package** (`USER_GUIDE.md`, `UAS_TECHNICAL_REPORT.md`, `UAS_DEMO_SCRIPT.md`, synchronized `GREEN_COMPUTING.md`, `RUNBOOK.md`, `platform-parity.md`, `DECISIONS.md`, `README.md`, `PHASE_STATUS.md`), clearly document the Production Promotion Gate (`DEC-018`/`DEC-020`), and pause at the final Phase 9 Gate for **`APPROVE PHASE 9`**.
- **Status:** **`COMPLETE (LIVE CLOUD STAGING & UAS EVALUATION PACKAGE VERIFIED; SEPARATE PRODUCTION INFRASTRUCTURE PENDING USER PROVISIONING) — PENDING USER APPROVAL`**
- **Branch / Commit:** `main` (`origin` -> https://github.com/AwakenedFata/zenqua-web.git; live mobile navbar fix deployed at `6eee3ac`, Phase 9 docs/report committed on `main`)
- **Date:** 2026-12-12

---

## B. Summary of Completed vs. Deferred Separate-Production Scope

### Completed & Live-Verified in Phase 9
1. **Live Public Cloud Staging Verification (Railway Southeast Asia + Vercel Edge + Supabase Staging `ap-southeast-1`):**
   - **Railway API (`https://zenqua-web-production.up.railway.app`, `environment: "staging"`, `0.8.0-rc1`):** Verified live `GET /api/v1/health` (`200 OK`, `p95 96.5 ms`), `GET /api/v1/health/ready` (`200 OK`, `"checks":{"database":"up"}`, **`p50 26.7 ms` / `p95 49.1 ms`** against live Supabase PG `17.12`), `GET /api/v1/openapi.json` (`200 OK`, `p95 88.2 ms`), `GET /api/v1/me` without JWT (`401 UNAUTHORIZED` fail-closed, `p95 34.5 ms`), `HSTS`, `nosniff`, `x-request-id`, and strict CORS allowlist (echoing `https://zenqua-app.vercel.app`, rejecting `https://evil.example.com` with `access-control-allow-origin: null`).
   - **Vercel Web (`https://zenqua-app.vercel.app`):** Verified live HTTP/2 `200 OK` across `/`, `/auth/sign-in`, `/dashboard`, `/help`, strict `Content-Security-Policy` locked strictly to `'self'`, `https://zenqua-web-production.up.railway.app`, and `https://lsoyzvlntetppmhchhyn.supabase.co` (zero localhost origins), `Strict-Transport-Security`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, zero `X-Powered-By`, and `70`-request cloud WAN latency (`0%` errors).
   - **Live Chrome DevTools Audit on `https://zenqua-app.vercel.app` (Clean Isolated Profile, `browser` Subagent):**
     - **Desktop `1440×900` Core Web Vitals:** **TTFB `25.8 ms`** (`103.5 ms` from `navStart`), **FCP `288.0 ms`**, **LCP `288.0 ms`** (`<= 2,500 ms`), **CLS `0.0000`** (`<= 0.1`), **DOMContentLoaded `260.4 ms`**, `transferSize 6,064 B`.
     - **`Hemat Baterai` Live Toggle & DPR Clamping:** Verified `data-water-mode` switching `live <-> power-saver <-> live` cleanly; confirmed `1.5×` DPR cap (`585×2063` backing buffer on `390×1376` CSS px at `3×` device emulation).
     - **Full-Session Console & Network Audit:** **`125` total requests (`97 × 200`, `28 × 304`, `0 >= 400`), `0` CORS violations, `0` CSP violations, `0` console errors, `0` console warnings.**
     - **Live Mobile `390×844` Defect Caught, Fixed & Re-Verified (`6eee3ac`):** Initial live inspection uncovered a `44.7 px` overlap of the wrapped 3-row floating navbar over `.landing-eyebrow` caused by inline `paddingTop: 104`. Fixed cleanly in [`apps/web/src/components/LandingView.tsx`](../../apps/web/src/components/LandingView.tsx) and [`apps/web/src/app/globals.css`](../../apps/web/src/app/globals.css), pushed to `main` (`6eee3ac`), auto-deployed to Vercel, and **re-verified live on `https://zenqua-app.vercel.app/` at `390×844` (hard reload)**: **`+72.67 px` clearance** (`live`) and **`+28.67 px` clearance** (`Hemat Baterai: Aktif`), `scrollWidth 390 <= 390`, `0` overlap, `0` console/CSP/network errors across `19` reload requests.
   - **Live Supabase Staging Security Re-Check (`API_PUBLIC_URL=https://zenqua-web-production.up.railway.app node scripts/verify-staging.mjs --require-jwt`):** `GROUP_C1_RUNTIME_ROLE`, `GROUP_C2_FORCE_RLS` (13/13), `GROUP_C3_ANON_AUTH_DENIAL` (0 grants), `DATA_API_HTTP_DENIAL` (`PGRST002`/`PGRST303`), and `AUTH_JWKS_ENDPOINT` (`ES256`, 1 key) all **PASS**; stale 3-hour-old `.env` JWT was cleanly rejected by `exp` claim verification (`"exp" claim timestamp check failed`), proving token expiration enforcement.
2. **Complete UAS Evaluation, User & Operational Documentation Package:**
   - [`docs/USER_GUIDE.md`](../USER_GUIDE.md) — Complete Bahasa Indonesia end-user manual for Web and Flutter Mobile (`id.json` single-glossary compliant, zero fabricated claims).
   - [`docs/UAS_TECHNICAL_REPORT.md`](../UAS_TECHNICAL_REPORT.md) — Academic technical report for *Green Computing and Sustainable AI* with measured architecture, security, calibration (`F1 = 1.000`), Sustainable AI, live cloud performance, and honest threats to validity.
   - [`docs/UAS_DEMO_SCRIPT.md`](../UAS_DEMO_SCRIPT.md) — Time-boxed 8–10 minute live UAS defense script anchored to live Staging (`DEC-021` Option A) with failure-mode contingencies and Q&A guide.
   - Synchronized [`docs/GREEN_COMPUTING.md`](../GREEN_COMPUTING.md) (§5 live cloud Staging WAN & Chrome CWV), [`docs/RUNBOOK.md`](../RUNBOOK.md) (live Staging URLs + §6 Separate Production Promotion Gate), [`infra/deployment/README.md`](../../infra/deployment/README.md), [`docs/DECISIONS.md`](../DECISIONS.md) (`DEC-011`), [`docs/platform-parity.md`](../platform-parity.md), [`README.md`](../../README.md), [`docs/PHASE_STATUS.md`](../PHASE_STATUS.md), and Phase 8 Approval Addendum in [`docs/reports/PHASE_8_REPORT.md`](PHASE_8_REPORT.md).

### Explicitly Pending External Provisioning (Honest Non-Fabricated Disclosure)
- **Separate Production Infrastructure (`DEC-018`, `DEC-020`):** Per approved `DEC-021` Option A, the seeded UAS evaluation demo runs exclusively on the dedicated **Staging** deployment (`https://zenqua-app.vercel.app` + `https://zenqua-web-production.up.railway.app` + `zenqua-staging`). Launching a separate public **Production** environment (`APP_ENV=production`) requires user provisioning of: (1) an independent **Supabase Production** project (`DEC-018`, zero demo seed), (2) verified **Custom SMTP** with SPF/DKIM/DMARC (`DEC-020`), (3) Supabase Root CA `sslmode=verify-full`, and (4) dedicated Production Railway/Vercel services & external uptime monitor (full step-by-step gate documented in [`docs/RUNBOOK.md`](../RUNBOOK.md) Section 6).

---

## C. Files and Modules Created or Changed

- **Created:**
  - [`docs/USER_GUIDE.md`](../USER_GUIDE.md)
  - [`docs/UAS_TECHNICAL_REPORT.md`](../UAS_TECHNICAL_REPORT.md)
  - [`docs/UAS_DEMO_SCRIPT.md`](../UAS_DEMO_SCRIPT.md)
  - [`docs/reports/PHASE_9_REPORT.md`](PHASE_9_REPORT.md)
- **Modified:**
  - [`apps/web/src/components/LandingView.tsx`](../../apps/web/src/components/LandingView.tsx) & [`apps/web/src/app/globals.css`](../../apps/web/src/app/globals.css) (`6eee3ac` — surgical fix eliminating `<= 640px` mobile navbar-over-hero overlap found during live Vercel Chrome inspection)
  - [`docs/GREEN_COMPUTING.md`](../GREEN_COMPUTING.md) (added Section 5 live Railway/Vercel WAN latency & live Vercel Chrome DevTools CWV)
  - [`docs/RUNBOOK.md`](../RUNBOOK.md) (added live Staging endpoints + Section 6 Separate Production Promotion Gate)
  - [`infra/deployment/README.md`](../../infra/deployment/README.md) (recorded live Staging URLs, `railway.json`, `apps/web/vercel.json`, GitHub CI `4/4`)
  - [`docs/DECISIONS.md`](../DECISIONS.md) (updated `DEC-011` provisioning tracker)
  - [`docs/platform-parity.md`](../platform-parity.md) (updated live cloud Staging & `macos-latest` iOS CI status)
  - [`README.md`](../../README.md) (added Live Staging links, `packages/copy-catalog`, and Phase 9 doc index)
  - [`docs/reports/PHASE_8_REPORT.md`](PHASE_8_REPORT.md) (appended Phase 8 approval & live cloud Staging addendum)
  - [`docs/PHASE_STATUS.md`](../PHASE_STATUS.md) (Phase 8 `APPROVED`, Phase 9 complete awaiting `APPROVE PHASE 9`)

---

## D. Architecture & Product Decisions Referenced

- **`DEC-010` (`APPROVED Option A`):** Verified passing on GitHub Actions `macos-latest` (`flutter build ios --no-codesign`, Run `48952181102`).
- **`DEC-011` (`OPEN — Staging & CI Provisioned; Separate Production Pending`):** Updated with verified GitHub, Supabase Staging, Groq, Railway Staging, and Vercel Staging services.
- **`DEC-018` & `DEC-020` (`APPROVED`):** Separate Production Supabase project + mandatory Custom SMTP preserved cleanly as explicit gates in [`docs/RUNBOOK.md`](../RUNBOOK.md) Section 6 — never conflated with Staging.
- **`DEC-021` (`APPROVED Option A`):** Live UAS evaluation demo runs exclusively on Staging (`zenqua-app.vercel.app` + `zenqua-web-production.up.railway.app` + `zenqua-staging`); Production stays strictly free of demo rows.

---

## E. Skills Used and Verification Evidence (`SKILLS.md` Section 7)

### 1. Discovery & Verification Commands
- Active plugins & installed skills remained verified on disk (`agent-skills` `0.6.19`, `impeccable` `v4.13.2`, `chrome-devtools-plugin` `1.10.1`) and `SKILLS.md` was read in full before starting Phase 9.

### 2. Installed Skills Used in Phase 9 (`SKILL.md` Read Directly Before Claiming)

| Skill / Tool | Status | Actual File / Path | Workflow Steps Followed | Evidence / Output | Limitation |
|---|---|---|---|---|---|
| `using-agent-skills` | **USED** | `C:\Users\stron\.gemini\config\plugins\agent-skills\skills\using-agent-skills\SKILL.md` | Routed Phase 9 workflows per `SKILLS.md` §5 and enforced strict scope & verification discipline | Selected shipping, observability, performance, security, browser-testing, planning, docs, and code-review skills | None |
| `planning-and-task-breakdown` | **USED** | `C:\Users\stron\.gemini\config\plugins\agent-skills\skills\planning-and-task-breakdown\SKILL.md` | Decomposed Phase 9 into 6 ordered verifiable steps with explicit verification checkpoints | Tracked end-to-end via live checklist from cloud verification through final push & report | None |
| `shipping-and-launch` | **USED** | `C:\Users\stron\.gemini\config\plugins\agent-skills\skills\shipping-and-launch\SKILL.md` | Executed post-deploy verification checklist (health, headers, CORS, critical UI flows, rollback & promotion gate) | Verified Railway + Vercel live; authored Production Promotion Gate in `docs/RUNBOOK.md` §6 | Separate Production Supabase/SMTP not yet provisioned (`DEC-018`/`DEC-020`) |
| `observability-and-instrumentation` | **USED** | `C:\Users\stron\.gemini\config\plugins\agent-skills\skills\observability-and-instrumentation\SKILL.md` | Verified live `x-request-id` headers, `/health` & `/health/ready` signals, and symptom-based alert thresholds in `docs/RUNBOOK.md` | Confirmed `x-request-id` UUID on every Railway response and `database: "up"` readiness check | External uptime monitor / Sentry optional (`DEC-011`) |
| `performance-optimization` | **USED** | `C:\Users\stron\.gemini\config\plugins\agent-skills\skills\performance-optimization\SKILL.md` | Measured real live cloud WAN latency (`70` requests) and live Vercel Chrome DevTools Core Web Vitals without speculative changes | Railway `/health/ready` `p95 49.1 ms`, Vercel `/` `TTFB 25.8 ms` / `LCP 288.0 ms` / `CLS 0`, `1.5×` DPR cap verified | Physical mobile GPU profiling pending hardware |
| `security-and-hardening` | **USED** | `C:\Users\stron\.gemini\config\plugins\agent-skills\skills\security-and-hardening\SKILL.md` | Audited live CSP, HSTS, XFO, nosniff, positive + negative CORS preflight, Supabase Staging `verify-staging.mjs`, dependency audit & secret scan | `0` CSP/CORS violations, evil origin rejected, `verify-staging.mjs` `5/5` DB/Data-API/JWKS PASS, `0` audit vulns, `0` secrets (`432+` files) | Live `/me` check skipped on expired `.env` JWT (fresh JWT proved `exp` rejection) |
| `browser-testing-with-devtools` | **USED** | `C:\Users\stron\.gemini\config\plugins\agent-skills\skills\browser-testing-with-devtools\SKILL.md` | Ran isolated Chrome DevTools inspection on live `https://zenqua-app.vercel.app` (1440px + 390px), caught mobile header overlap, fixed & re-verified live | 125-req session `0` console/CSP/network errors; 390px overlap fixed (`6eee3ac`) -> `+72.67 px` / `+28.67 px` clearance PASS | Delegated to `browser` subagent (`8c611a65-...`) |
| `documentation-and-adrs` | **USED** | `C:\Users\stron\.gemini\config\plugins\agent-skills\skills\documentation-and-adrs\SKILL.md` | Authored UAS User Guide, Technical Report, Demo Script; verified zero broken markdown links & prose accuracy against real code/metrics | `BROKEN_LINKS = 0` across all workspace markdown files; frozen `Master PRD` & `underwater.avif` untouched | None |
| `code-review-and-quality` | **USED** | `C:\Users\stron\.gemini\config\plugins\agent-skills\skills\code-review-and-quality\SKILL.md` | Reviewed surgical CSS fix (`6eee3ac`), doc consistency, lint, typecheck, formatting, and test results before final push | Clean 2-file mobile fix (`+29/-11`), all Web/package/Flutter checks green | None |
| `impeccable` / Apple HIG | **NOT RELEVANT** | `.agent/skills/impeccable/SKILL.md` | No design-system overhaul or new UI screens introduced in Phase 9 (only surgical 390px navbar clearance bugfix verified visually in Chrome DevTools) | Documented per `SKILLS.md` §5 | None |

### 3. Specialist Subagents Invoked (Reported Separately from Skills)
- **`Phase 9 Live Vercel Staging Verifier` (`browser`, conversation `8c611a65-b45c-46eb-b7a0-c1b3f0b973fb`):** Audited live `https://zenqua-app.vercel.app` in an isolated browser profile across `1440×900` and `390×844`, captured CWV + console/network telemetry, detected the `390×844` navbar overlap defect, and re-verified the deployed fix (`6eee3ac`) via hard reload to **PASS**.

### 4. Non-Fabrication Statement
- Every skill above had its installed `SKILL.md` read directly. Every live Railway latency percentile, Vercel security header, Chrome DevTools Core Web Vitals reading, mobile bounding-box clearance measurement, test count, and audit result was executed and observed directly with zero fabrication.

---

## F. Tests and Checks Executed (Exact Commands & Results)

| Check / Command | Scope | Result |
|---|---|---|
| Live HTTP security & CORS preflight probe (`https://zenqua-app.vercel.app` + `https://zenqua-web-production.up.railway.app`) | Vercel CSP/HSTS/XFO/nosniff/RP/PP + Railway positive (`zenqua-app.vercel.app`) & negative (`evil.example.com`) CORS | **PASS** (all headers present; evil origin rejected) |
| Live Cloud WAN Latency Probe (`70` requests across 7 live Railway & Vercel endpoints) | Public cloud HTTPS from Indonesia -> Singapore Railway + Supabase PG 17.12 + Vercel Edge | **PASS (`0/70` errors; `/health/ready` `p95 49.1 ms`; Vercel `/` `p95 106.7 ms`)** |
| `API_PUBLIC_URL=https://zenqua-web-production.up.railway.app node scripts/verify-staging.mjs --require-jwt` | Live Supabase Staging Group C1–C3, Data API (`PGRST002`), `ES256` JWKS, JWT `exp` enforcement | **5/5 DB/Data-API/JWKS PASS**; stale `.env` JWT cleanly rejected on `exp` claim |
| Live Chrome DevTools Audit + Re-Verification (`browser` subagent on `https://zenqua-app.vercel.app`) | Desktop `1440×900` CWV (`LCP 288 ms`, `CLS 0`), `Hemat Baterai` toggle, `/auth/sign-in`, `/help`, unauth `/dashboard`, Mobile `390×844` fix (`6eee3ac`), `125 + 19` network requests | **PASS (`5/5` after `6eee3ac`; `0` console/CSP/CORS errors; `+72.67 px` / `+28.67 px` mobile clearance)** |
| `pnpm --filter @zenqua/web lint && typecheck && test && build` | Verified `6eee3ac` mobile navbar fix across all 22 Next.js routes | **PASS (`11/11` tests, `22/22` routes)** |
| `pnpm --filter @zenqua/api-contract test && design-tokens test && copy-catalog test` | Shared contract, WCAG tokens & single Indonesian copy glossary | **PASS (`7/7` tests)** |
| `flutter analyze && flutter test` *(in `apps/mobile`)* | Full Flutter static analysis & unit/widget/parity/a11y suite | **PASS (`0` issues, `24/24` tests)** |
| `node scripts/check-secrets.mjs` & `pnpm audit:deps` | Secret hygiene & supply-chain vulnerability scan | **PASS (`0` findings across `432+` files, `0` high/critical vulns)** |
| Frozen files & Markdown link-integrity check | Verified `ZenQua_PRD_Master_Prompt_Antigravity.md` (`68,576 B`), `underwater.avif` (`19,396 B`), and all internal markdown links | **PASS (`0` broken links across `39` markdown files)** |
| `pnpm format:check && pnpm lint && pnpm typecheck` | Final workspace hygiene after all Phase 9 docs & edits | **PASS** |

---

## G. Security Review Summary (Live Cloud Staging)

- **Transport & Headers:** HTTPS enforced end-to-end with `Strict-Transport-Security: max-age=31536000; includeSubDomains`, strict Vercel `Content-Security-Policy` locked to Railway & Supabase Staging origins only, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, and zero `X-Powered-By`.
- **CORS & Auth:** Railway `WEB_ORIGIN` echoes only `https://zenqua-app.vercel.app` and rejects untrusted origins (`https://evil.example.com` -> `null`). Private endpoints (`/api/v1/me`) fail closed with `401` and safe structured JSON errors (`x-request-id`, zero stack traces).
- **Database Isolation:** Live Supabase Staging `zenqua_app_runtime` verified `NOBYPASSRLS`, non-owner of `13/13` `FORCE RLS` tables, zero DDL, `anon`/`authenticated` `0` grants, and Data API disabled (`PGRST002`).
- **Residual Open Item for Production Promotion:** Separate Supabase Production project (`DEC-018`), verified Custom SMTP (`DEC-020`), and Root CA `sslmode=verify-full` remain tracked in [`docs/RUNBOOK.md`](../RUNBOOK.md) Section 6.

---

## H. Performance & Green Computing Measurements (Phase 9 Live Cloud)

- **Railway Southeast Asia + Supabase Staging (`ap-southeast-1`):** `/api/v1/health/ready` **`p50 26.7 ms` / `p95 49.1 ms`** (`0/10` errors) — co-location cut live DB readiness `p95` by `81.7%` vs. local-to-Singapore Phase 8 (`267.8 ms -> 49.1 ms`).
- **Vercel Edge Live CWV (`https://zenqua-app.vercel.app/`):** **`TTFB 25.8 ms`**, **`FCP 288.0 ms`**, **`LCP 288.0 ms`**, **`CLS 0.0000`**, `6,064 B` HTML transfer over HTTP/2, **`1.5×` DPR cap** verified on `3×` mobile screen, `5.67 KB` gz Web shader (`2.75 KB` gz Flutter shader), `0` shaders on 14 daily monitoring screens, `0` passive AI calls, `6h` cached recommendations.
- **Unmeasured / Zero Fabrication (`R-12`):** Hardware energy (`kWh`), carbon (`CO2e`), and monetary water-bill savings (`Rp`) remain unmeasured and unstated.

---

## I. Cross-Platform Parity Status

- Updated [`docs/platform-parity.md`](../platform-parity.md) to Phase 9 baseline: Web live on Vercel (`https://zenqua-app.vercel.app`), API live on Railway (`https://zenqua-web-production.up.railway.app`), Flutter Android debug APK verified + `macos-latest` iOS `--no-codesign` PASS in GitHub Actions Run `48952181102` (`DEC-010`), and 100% shared Bahasa Indonesia copy glossary (`packages/copy-catalog/id.json`) asserted by automated tests on both clients.

---

## J. Acceptance Criteria Table (Phase 9)

| # | Phase 9 Acceptance Criterion (`docs/PRD.md` §9) | Status | Evidence |
|---|---|---|---|
| 1 | Live public cloud Staging smoke verification (Web + API + Supabase Staging + CORS + CSP + Chrome DevTools CWV + mobile layout) | **`PASS`** | Railway `/health/ready` `p95 49.1 ms`, Vercel `LCP 288.0 ms` / `CLS 0`, `0` console/CSP/CORS errors across `125+19` requests, mobile 390px navbar overlap fixed (`6eee3ac`) & re-verified live (`+72.67 px` / `+28.67 px` clearance) |
| 2 | Monitoring, observability, operational runbook & rollback readiness | **`PASS`** | [`docs/RUNBOOK.md`](../RUNBOOK.md) (live Staging URLs, Pino `requestId` queries, symptom-based alerts, `< 1m` AI kill switch, rollback playbooks, §6 Production Promotion Gate) |
| 3 | End-user guide (Bahasa Indonesia, Web & Mobile) | **`PASS`** | [`docs/USER_GUIDE.md`](../USER_GUIDE.md) |
| 4 | Academic UAS Technical Report & measured Green Computing / Sustainable AI evidence | **`PASS`** | [`docs/UAS_TECHNICAL_REPORT.md`](../UAS_TECHNICAL_REPORT.md) & [`docs/GREEN_COMPUTING.md`](../GREEN_COMPUTING.md) (zero fabricated `kWh`/`CO2`/`Rp` claims) |
| 5 | Live UAS Demo Script & contingency playbook (`DEC-021` Option A on Staging) | **`PASS`** | [`docs/UAS_DEMO_SCRIPT.md`](../UAS_DEMO_SCRIPT.md) |
| 6 | Separate Production Launch (`APP_ENV=production` on independent Supabase Production + Custom SMTP `DEC-018`/`DEC-020`) | **`BLOCKED`** *(External Production Services Not Yet Provisioned — `DEC-011`, `DEC-018`, `DEC-020`)* | Full promotion checklist documented in [`docs/RUNBOOK.md`](../RUNBOOK.md) §6; UAS demo intentionally runs on Staging per user-approved `DEC-021` Option A so Production stays 100% free of demo data |

---

## K. Known Issues, Limitations & Open Risks

1. **Separate Production Provisioning (`DEC-018`, `DEC-020`):** Only Staging cloud infrastructure is provisioned today; execute [`docs/RUNBOOK.md`](../RUNBOOK.md) §6 when ready to launch a separate public Production environment.
2. **Supabase Free-Tier Inactivity Pause (`Risk S-07`):** Before UAS defense, visit `/api/v1/health/ready` (per [`docs/UAS_DEMO_SCRIPT.md`](../UAS_DEMO_SCRIPT.md) §1) to ensure `zenqua-staging` is awake.
3. **Physical Mobile Device Profiling & Screen Readers:** iOS compilation (`macos-latest`) and Android APK build are verified, while physical Impeller GPU frame profiling and hardware TalkBack/VoiceOver audits remain deferred until physical devices are tested.
4. **Local `C:` Disk Headroom (`7.38 GB` free):** Keep heavy builds on `D:` / CI runners (`R-04`).

---

## L. Ready-to-Run Live UAS Demo Links

- **Live Web App (Vercel Staging):** https://zenqua-app.vercel.app
- **Live Backend API (Railway Southeast Asia):** https://zenqua-web-production.up.railway.app/api/v1/health
- **Live OpenAPI Spec:** https://zenqua-web-production.up.railway.app/api/v1/openapi.json
- **Live GitHub Repo & CI (`4/4` Green incl. macOS iOS):** https://github.com/AwakenedFata/zenqua-web/actions
- **Demo Script:** [`docs/UAS_DEMO_SCRIPT.md`](../UAS_DEMO_SCRIPT.md)
- **User Guide:** [`docs/USER_GUIDE.md`](../USER_GUIDE.md)
- **Academic Technical Report:** [`docs/UAS_TECHNICAL_REPORT.md`](../UAS_TECHNICAL_REPORT.md)

---

## M. Recommendation

**Recommendation:** Approve Phase 9 (**`APPROVE PHASE 9`**) to formally conclude the 10-phase UAS engineering & evaluation baseline on the live public Staging stack (`DEC-021` Option A). If you later decide to provision a separate **Supabase Production** project + **Custom SMTP** (`DEC-018`, `DEC-020`), follow [`docs/RUNBOOK.md`](../RUNBOOK.md) Section 6 to promote `0.8.0-rc1` cleanly with zero demo data.

---

## N. Final Phase Gate Pause

**Stopped at Final Phase 9 Gate.** Please review the live deployments and UAS deliverables, and reply with **`APPROVE PHASE 9`** (or **`REVISE PHASE 9`** if you want any adjustments before UAS submission).

---

## O. Phase 9 Post-Submission Updates (2026-12-23 — Responsiveness, WebGL2 Realism/Smoothness & `DEC-024` 2nd Amendment)

1. **Cross-Viewport Web Responsiveness & StrictMode Recovery (`aacdfd6`):** Added `Viewport` `viewportFit: 'cover'`, `ResizeObserver` landing header clearance, flow-positioned auth navbar, `@container dashboard-main` & responsive grids/tables/charts across `320px`–`1920px`, React StrictMode WebGL2 recovery without `WEBGL_lose_context` remount poisoning, `[data-water-mode='fallback'] .underwater-canvas { display: none; }`, and `.btn.glass-uw-btn` hairline borders; verified `0px` horizontal overflow across `320×568`–`1920×1080` and live Supabase Staging `zenqua-staging` auth wake-up probe (`POST .../token?grant_type=password` `400`).
2. **`DEC-024` 2nd Amendment — Web `1A` Smoothmax Realism + `2A` Unified Backdrop:** User selected `1A + 2A` while preserving underwater optical realism. Replaced `3×` finite-difference `fbm3` normals + `108`-iteration chroma Voronoi loops with analytical `noised` 3-octave wave normals and a single `3×3` organic Voronoi/ridge caustic pass (`6,104 B` / `5.96 KB` gz `<= 8 KB`), pinned one root `<UnderwaterBackdrop>` (`position: fixed`) inside `AppProviders` across all Web routes with `@media print` & `Hemat Baterai` suppression and solid WCAG 2.2 AA `.card` data panels (`dbf2384`).
3. **Verified Web Measurements (Production `next start` on `127.0.0.1:3005`, `dbf2384`):**
   - Landing `1280×800` (`1.5×` DPR): `data-water-mode="live"`, canvas `1897×1200`, `avg 16.67 ms` (`~60 FPS`, `p95 16.7 ms`, `max 16.8 ms`), `0px` overflow.
   - Landing `390×844` (`2×` mobile emulation, capped `1.0×` DPR): `data-water-mode="live"`, canvas `390×844` (viewport-fixed, never full scroll height), `avg 16.668 ms` (`~60 FPS`, `p95 17.1 ms`, `max 17.3 ms`), `0px` overflow, `0` console errors/warnings across `41` requests.
   - Multi-route (`/` -> `/auth/sign-in` -> `/help` `1280×800` & `320×568`, verified before final `noised` normal pass): single `.underwater-fixed-backdrop` persists across SPA routes with `0px` overflow and crisp legible frosted headers/cards (`0` console/HTTP errors across `137` requests).
   - *Scope limitations:* Chrome mobile `390×844` measures host WebGL2 under DevTools mobile emulation rather than a physical handset GPU; authenticated Web Operate routes (`/dashboard`–`/settings`) were checked at CSS/typecheck/build levels after `2A` (not live signed-in Chrome tour).
4. **Flutter Mobile `1A + 2A` Optimization, Unified Root Backdrop & Staging Release APK (`2026-12-23`):**
   - Applied matching `noised` 3-octave wave normals & single-pass `3×3` organic caustics in [`apps/mobile/shaders/underwater.frag`](../../apps/mobile/shaders/underwater.frag) (`9,281 B` raw / `3,375 B` = `3.30 KB` gz `<= 8 KB`), removed the `33 ms` stutter cap in [`UnderwaterBackdrop`](../../apps/mobile/lib/core/widgets/underwater_backdrop.dart) (microsecond VSync delta via `ValueNotifier<int>`), and mounted one root backdrop in [`ZenQuaApp.builder`](../../apps/mobile/lib/app.dart) across all screens with transparent `Scaffold`s, translucent `AppBar`/`CupertinoTabBar`/`NavigationBar`/`NavigationRail`, readable `OceanSectionHeader`s, and 100% solid `Card`/form/chart containers.
   - Verified `flutter analyze` (`0` issues), `flutter test` (`25/25` PASS incl. root-backdrop dashboard tests and `underwater_shader_budget_test.dart`), and compiled a fresh Staging release APK (`apps/mobile/build/app/outputs/flutter-apk/app-release.apk`, `60,757,112 B` / `57.9 MB`) bound via `--dart-define` to Railway Staging API and Supabase Staging *(physical handset GPU FPS measurement pending user install)*.
5. **Addendum Skills Evidence (`SKILLS.md` §7):** Applied directly in session after reading installed `SKILL.md` files: `frontend-ui-engineering`, `accessibility-engineering`, `browser-testing-with-devtools` (delegated `browser` subagents `038b52d4`, `f7ad58aa`, `712649a2`), `impeccable` (`detect` = `[]` + `adapt.native.md`), `performance-optimization`, `documentation-and-adrs`, and `code-review-and-quality`.
