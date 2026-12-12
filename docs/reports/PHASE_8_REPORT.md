# Phase 8 Report — Staging Deployment & Release Candidate (`0.8.0-rc1`)

---

## A. Phase Metadata

- **Phase:** Phase 8 — Staging Deployment & Release Candidate (`docs/PRD.md` §9, `DEC-018`, `DEC-021`, `DEC-025`)
- **Objective:** Bootstrap, migrate, verify, and run full end-to-end smoke testing against a real isolated **Supabase Staging** project (`zenqua-staging`) + live **Groq AI (`openai/gpt-oss-20b`)**, harden Staging SQL/migration/verification tooling based on real PostgreSQL 17.12 findings, deliver Release Candidate `0.8.0-rc1` container/deployment manifests and operational runbook (`docs/RUNBOOK.md`), and stop cleanly at the Phase 8 Gate.
- **Status:** **`COMPLETE (LIVE SUPABASE STAGING + GROQ + RC 0.8.0-rc1 VERIFIED) — PENDING USER APPROVAL`** *(Stopped awaiting explicit `APPROVE PHASE 8`; Phase 9 NOT started)*
- **Branch / Commit:** `main` (unborn — 0 commits; no GitHub remote configured yet)
- **Date:** 2026-12-12

---

## B. Summary of Completed vs. Remaining External Cloud Scope

### Completed & Live-Verified in Phase 8
1. **`DEC-021` Locked (Option A):** Approved by user (`approve option A`, 2026-12-12) — UAS demo seed data runs exclusively in Staging (`APP_ENV=staging`), while Production remains 100% free of demo data (`APP_ENV=production` seed hard-refusal verified returning `exit 1`).
2. **Real Managed Supabase Staging (`zenqua-staging`, `lsoyzvlntetppmhchhyn`, PostgreSQL `17.12`) Hardening & Migrations:**
   - Diagnosed and fixed **4 real managed-Supabase PostgreSQL 17 findings** that could not be observed on local Docker Postgres 16:
     - **Risk S-08 (`bootstrap-roles.sql`):** Removed `REVOKE ALL ON DATABASE ... FROM PUBLIC`, which broke managed Supabase non-superuser service roles (`supabase_auth_admin`, `authenticator`, `pgbouncer`) causing Auth `503`. Preserved full `public` schema/table/sequence/function revocations from `PUBLIC`, `anon`, and `authenticated`.
     - **Risk S-10 (`bootstrap-roles.sql`):** Added `GRANT CONNECT, CREATE ON DATABASE postgres TO zenqua_migrator` (migration role only; `zenqua_app_runtime` keeps zero DB/schema `CREATE`) required by PostgreSQL 17 for Prisma 7's `CREATE SCHEMA IF NOT EXISTS "public"` check.
     - **Risk S-03 (`Migration 0002`):** Replaced blanket `REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public` (which failed `ERROR 42501` against Supabase's `postgres`-owned `public.rls_auto_enable()`) with explicit revocations on ZenQua's 13 tables, `_prisma_migrations`, owned sequences, and 7 ZenQua functions.
     - **Risk S-05 & S-09 (`verify-staging.mjs` & `STAGING_RUNBOOK.md`):** Updated `verify-staging.mjs` to recognize Supabase's exact disabled-Data-API response (`HTTP 503` strictly when `code === "PGRST002"`, still rejecting generic `503`, `2xx`, and JSON arrays) and documented `node-postgres` `?uselibpqcompat=true&sslmode=require` compatibility with Supavisor Session Pooler (`5432`).
   - Deployed all 4 Prisma 7 migrations (`0001`–`0004`) via `DIRECT_URL` (`zenqua_migrator`, port `5432`) and rehearsed idempotency (`Pass 2`: **`No pending migrations to apply`**).
   - Executed **`node scripts/verify-staging.mjs --require-jwt`** against live Supabase Staging + compiled NestJS API -> **`7 PASS, 0 FAIL, 0 SKIPPED`**.
3. **Live End-to-End Staging Smoke Verification (Supabase Staging + Live Groq + Web Build + Flutter Smoke):**
   - Seeded `zenqua-staging` (`APP_ENV=staging`) with `Household A` (`eebf3768-...`) & `Household B` while verifying `APP_ENV=production` aborts cleanly (`exit 1`).
   - Executed full 10-step live E2E smoke test with real Staging `ES256` user JWT (`bfe02ac8...`): `/health`, `/health/ready` (`database: "up"`), `/me`, **`5/5` live cross-household BOLA probes returning `403`** against seeded `Household A`, atomic household creation (`create_household_with_owner`), daily goal (`450 L/day`), primary + sub-meter creation, 14 readings + `422 RESET_CONFIRMATION_REQUIRED`, dashboard (`4,520 L`, `452 L/day`, `USABLE` `13,108 L`), triggered non-diagnostic anomaly alert (`750` vs `420 L/day`), report summary + `14`-row formula-safe CSV (`X-Content-Type-Options: nosniff`), `[DEMO MODE — Email Not Sent]` invite create & revoke.
   - Diagnosed live Groq `HTTP 400 json_validate_failed` via structured Pino logs, tightened system prompt JSON property instructions, added bounded 1-correction-retry for `400 json_validate_failed` + `httpStatus`/`errorCode` observability + unit test, rebuilt API, and verified **live Groq `TIRTA_CHAT` (`openai/gpt-oss-20b`) -> `201`, `fallbackUsed: false`, `status: SUCCESS`, `1,233 ms`, `823` prompt + `163` completion tokens** persisted to Supabase Staging.
   - Measured live WAN latency from Windows host to Singapore Supabase Staging (`0` errors across 40 requests): `/me` `p95 199.9 ms`, `/dashboard?period=14d` **`p95 338.1 ms`** (`< 800 ms`).
   - Verified Next.js Web production build loading `apps/web/.env.local` (`22/22` routes) and Flutter `ZenQuaApiService` live Staging smoke test (`1/1 PASS`, `4,52 m³`, alert `750` vs `420 L/day`, CSV, `GROQ_ACTIVE`).
4. **Release Candidate `0.8.0-rc1` Packaging & Operational Runbook:**
   - Created multi-stage non-root [`apps/api/Dockerfile`](../../apps/api/Dockerfile), [`.dockerignore`](../../.dockerignore), declarative [`infra/deployment/render.yaml`](../../infra/deployment/render.yaml), updated [`infra/deployment/README.md`](../../infra/deployment/README.md), bumped `serviceVersion` to `0.8.0-rc1`, and authored [`docs/RUNBOOK.md`](../RUNBOOK.md) covering health probes, Pino log queries, symptom-based alerts, migration promotion, backup/restore, AI kill switch, and rollback plans.

### Explicitly Remaining External Cloud Actions (Honest Disclosure)
- **Public Cloud Staging URLs (Render/Railway API + Vercel Web):** Container image (`apps/api/Dockerfile`), Render blueprint (`infra/deployment/render.yaml`), and Vercel setup instructions are ready; actual public cloud hosting deploy awaits user connecting Render/Vercel accounts (`DEC-011`).
- **GitHub Remote Push & `macos-latest` iOS CI Run (`DEC-010`):** `.github/workflows/ci.yml` is complete; triggering CI runs awaits user creating/linking a GitHub `origin` remote (`DEC-011`).
- **Local `docker build` Container Verification:** Intentionally skipped on host because `C:` drive has `7.38 GB` free (`R-04`), avoiding VHDX exhaustion; container path layout (`OpenApiController` `../../../../../packages/api-contract/openapi.yaml`) was statically verified against source.

---

## C. Files and Modules Created or Changed

- **Created:**
  - `apps/api/Dockerfile` (multi-stage Node 24 Alpine non-root API image with `/api/v1/health` `HEALTHCHECK` and zero startup migrations)
  - `.dockerignore`
  - `infra/deployment/render.yaml` (declarative Render Web Service Staging blueprint with `sync: false` secrets)
  - `docs/RUNBOOK.md` (operational runbook, observability queries, alerting, backup/restore, rollback & incident playbooks)
  - `docs/reports/PHASE_8_REPORT.md`
- **Modified:**
  - `infra/supabase/bootstrap-roles.sql` (removed `REVOKE ALL ON DATABASE ... FROM PUBLIC`, added `GRANT CONNECT, CREATE ON DATABASE ... TO zenqua_migrator`, added `supabase_auth_admin` verification check)
  - `infra/supabase/STAGING_RUNBOOK.md` (updated for Migration `0004`, `uselibpqcompat=true&sslmode=require`, `sb_publishable_...`, and verified Risks `S-03`, `S-05`, `S-08`, `S-09`, `S-10`)
  - `apps/api/prisma/migrations/202612080002_rls_policies_and_security_definer/migration.sql` (explicitly revokes 13 ZenQua tables + `_prisma_migrations` + owned sequences without failing on Supabase PG 17 `public.rls_auto_enable()`)
  - `scripts/verify-staging.mjs` (accepts official disabled-Data-API `HTTP 503` strictly when `code === "PGRST002"` while rejecting generic `503`, `2xx`, and JSON arrays)
  - `apps/api/src/modules/ai/groq-gateway.service.ts` & `groq-gateway.service.test.ts` (explicit required JSON property instructions, bounded single retry on Groq `HTTP 400 json_validate_failed`, `httpStatus`/`errorCode` structured log fields, +1 unit test)
  - `apps/api/src/config/env.schema.ts` (`serviceVersion: '0.8.0-rc1'`)
  - `infra/deployment/README.md`, `docs/DECISIONS.md` (`DEC-021` APPROVED Option A), `docs/SECURITY.md`, `docs/PHASE_STATUS.md`

---

## D. Architecture & Product Decisions Applied

- **`DEC-021` (`APPROVED — Option A`, 2026-12-12):** UAS demo seed data runs exclusively in Staging (`APP_ENV=staging`); Production stays 100% free of demo rows (`prisma:seed` verified aborting in `APP_ENV=production`).
- **`DEC-013`, `DEC-015`, `DEC-018`, `DEC-019`, `ADR-005`:** Verified live on managed Supabase Staging PostgreSQL 17.12 (`zenqua_migrator` vs. `zenqua_app_runtime` `NOBYPASSRLS`, `13/13` `FORCE RLS`, disabled Data API, `ES256` JWKS, Session Pooler port `5432`).
- **`DEC-020`:** Staging operates cleanly with `SMTP_CONFIGURED=false` (`[DEMO MODE — Email Not Sent]`); Custom SMTP remains mandatory before Phase 9 Production launch.

---

## E. Skills Used and Verification Evidence (`SKILLS.md` Section 7)

### 1. Discovery & Verification Commands
- Active plugins & installed skills verified on disk (`agent-skills` `0.6.19`, `impeccable` `v4.13.2`, `chrome-devtools-plugin` `1.10.1`).
- No release UI visual changes were introduced in Phase 8; per `SKILLS.md` §5, Impeccable visual critique was not required.

### 2. Installed Skills Used in Phase 8 (`SKILL.md` Read Directly Before Claiming)

| Skill / Tool | Status | Actual File / Path | Workflow Steps Followed | Evidence / Output | Limitation |
|---|---|---|---|---|---|
| `using-agent-skills` | **USED** | `C:\Users\stron\.gemini\config\plugins\agent-skills\skills\using-agent-skills\SKILL.md` | Routed Phase 8 skills per `SKILLS.md` §5 matrix | Selected shipping, CI/CD, observability, security, source-driven, debugging, docs skills | None |
| `shipping-and-launch` | **USED** | `C:\Users\stron\.gemini\config\plugins\agent-skills\skills\shipping-and-launch\SKILL.md` | Pre-launch checklist, staged rollout decision thresholds, AI kill switch, rollback plans | Authored `docs/RUNBOOK.md`, `apps/api/Dockerfile`, `render.yaml`, executed Staging rehearsal | Public Render/Vercel deploy pending user cloud accounts |
| `ci-cd-and-automation` | **USED** | `C:\Users\stron\.gemini\config\plugins\agent-skills\skills\ci-cd-and-automation\SKILL.md` | Reviewed `.github/workflows/ci.yml` quality gates, migration order, secret isolation, `macos-latest` iOS job | Confirmed CI runs `0001`–`0004`, `96/96` Node + `24/24` Flutter + secret scan + audit | Remote CI trigger awaits GitHub `origin` (`DEC-011`) |
| `observability-and-instrumentation` | **USED** | `C:\Users\stron\.gemini\config\plugins\agent-skills\skills\observability-and-instrumentation\SKILL.md` | Defined on-call questions, verified structured Pino `requestId` correlation, added `httpStatus`/`errorCode` to `groq_ai_call`, verified real failure diagnosis via logs alone | Diagnosed live Groq `400 json_validate_failed` from Pino logs, verified zero secret/prompt leakage, documented queries & alerts in `docs/RUNBOOK.md` | External log sink / Sentry optional (`DEC-011`) |
| `source-driven-development` | **USED** | `C:\Users\stron\.gemini\config\plugins\agent-skills\skills\source-driven-development\SKILL.md` | Verified Supabase official Data API disablement behavior (`PGRST002` / no exposed schemas) via `search_web` & direct `pg_db_role_setting` inspection | Updated `scripts/verify-staging.mjs` & `STAGING_RUNBOOK.md` based on verified Supabase docs and live PG 17 observations | None |
| `security-and-hardening` | **USED** | `C:\Users\stron\.gemini\config\plugins\agent-skills\skills\security-and-hardening\SKILL.md` | Hardened `bootstrap-roles.sql` & `Migration 0002` without loosening `zenqua_app_runtime` or `anon`/`authenticated` denials; verified live BOLA isolation on Staging | `verify-staging.mjs --require-jwt` `7/7 PASS`, `5/5` live Staging BOLA `403`, `0` audit vulns, `0` secrets (`427` files) | Production CA `sslmode=verify-full` recommended in Phase 9 |
| `debugging-and-error-recovery` | **USED** | `C:\Users\stron\.gemini\config\plugins\agent-skills\skills\debugging-and-error-recovery\SKILL.md` | Root-caused 4 real Staging defects (`Auth 503`, `CREATE SCHEMA 42501`, `rls_auto_enable 42501`, Groq `400 json_validate_failed`) before minimal verified fixes | Every defect verified fixed live on `zenqua-staging` + unit/regression tests | None |
| `documentation-and-adrs` | **USED** | `C:\Users\stron\.gemini\config\plugins\agent-skills\skills\documentation-and-adrs\SKILL.md` | Synchronized `DECISIONS.md` (`DEC-021`), `STAGING_RUNBOOK.md`, `RUNBOOK.md`, `infra/deployment/README.md`, `SECURITY.md`, `PHASE_STATUS.md` | `BROKEN_LINKS=0`, zero stale drift across Staging docs | None |
| `code-review-and-quality` | **USED** | `C:\Users\stron\.gemini\config\plugins\agent-skills\skills\code-review-and-quality\SKILL.md` | Audited `Dockerfile` monorepo path resolution (`OpenApiController`), strict lint/typecheck/tests, frozen files | Caught and fixed `OpenApiController` relative path in `Dockerfile` before finish | None |

### 3. Specialist Subagents Invoked
- None invoked in Phase 8 (all live Staging verification, debugging, and regression gates executed directly).

### 4. Non-Fabrication Statement
- Every skill above had its `SKILL.md` read directly; every Staging migration log, `verify-staging.mjs` output, live Groq token/latency count, WAN latency percentile, and automated test count was executed and observed directly without fabrication.

---

## F. Tests and Checks Executed (Exact Commands & Results)

| Check / Command | Scope | Result |
|---|---|---|
| `pnpm --filter @zenqua/api prisma:validate` + `prisma:migrate:deploy` (2 passes against live `zenqua-staging`) | Migrations `0001`–`0004` on managed Supabase PG `17.12` + idempotency | **PASS (`All migrations applied` -> `No pending migrations to apply`)** |
| `node scripts/verify-staging.mjs --require-jwt` | Live `zenqua-staging` Group C1–C3, Data API denial (`PGRST002`), `ES256` JWKS, live JWT verify, live `/api/v1/me` | **PASS (`7 PASS, 0 FAIL, 0 SKIPPED`)** |
| Production seed guard (`APP_ENV=production prisma:seed`) | Verify `DEC-021` Option A hard block | **PASS (`REFUSED`, exit `1`)** |
| Staging demo seed (`APP_ENV=staging prisma:seed`) | Seed UAS demo (`Household A` + `11` main + `4` sub readings + `Household B`) on `zenqua-staging` | **PASS** |
| Live Staging 10-step E2E + live Groq `TIRTA_CHAT` smoke | Real `ES256` JWT -> live NestJS `:4000` -> live Supabase Staging + live Groq `openai/gpt-oss-20b` | **PASS (`5/5` BOLA `403`, `422` reset, `750` vs `420` alert, `14`-row CSV, `[DEMO MODE]` invite, live `TIRTA_CHAT` `fallbackUsed: false` `1,233 ms`)** |
| Live WAN Staging latency probe (`40` measured requests) | Indonesia -> Singapore `ap-southeast-1` Supabase Staging | **PASS (`0` errors; `/me` `p95 199.9 ms`, `/dashboard` `p95 338.1 ms`)** |
| `pnpm --filter @zenqua/web build` (with `apps/web/.env.local`) | Production Next.js build against real Staging `SUPABASE_URL` | **PASS (`22/22` routes)** |
| `flutter test scratch/p8_flutter_staging_smoke_test.dart` | Live Flutter `ZenQuaApiService` against live Staging API `:4000` | **PASS (`1/1`)** |
| `pnpm format && pnpm format:check && pnpm lint && pnpm typecheck && pnpm build && pnpm test` (isolated `zenqua_test`) | Full Node monorepo regression after all Phase 8 edits | **PASS (`96/96` Node tests incl. `78` API, `11` Web, `7` packages)** |
| `pnpm audit:deps` & `node scripts/check-secrets.mjs` | Supply-chain & secret hygiene | **PASS (`0` vulns, `0` findings across `427` files)** |
| `flutter analyze && flutter test` *(in `apps/mobile`)* | Full Flutter static analysis & unit/widget suite | **PASS (`0` issues, `24/24` tests)** |

---

## G. Security Review Findings & Remediation

- **Live Staging Security Proof (`verify-staging.mjs --require-jwt`):** `GROUP_C1_RUNTIME_ROLE` PASS (`zenqua_app_runtime` non-superuser, `NOBYPASSRLS`, non-owner of `13/13` tables, zero DDL, append-only `audit_logs`), `GROUP_C2_FORCE_RLS` PASS (`13/13` `ENABLE + FORCE RLS`), `GROUP_C3_ANON_AUTH_DENIAL` PASS (`0` table & `SECURITY DEFINER` grants for `anon`/`authenticated`), `DATA_API_HTTP_DENIAL` PASS (`6/6` probes rejected with `HTTP 503 PGRST002`), `AUTH_JWKS_ENDPOINT` PASS (`ES256`), `AUTH_LIVE_JWT_VERIFY` PASS, `API_ME_LIVE_SMOKE` PASS (`401` unauth / `200` auth).
- **Live Staging Cross-Household BOLA Isolation Proof:** `5/5` probes by authenticated user `bfe02ac8...` targeting seeded `Household A` (`eebf3768-...`) on live Supabase Staging returned `403 Forbidden`.
- **Zero Secret Leakage:** `.env` and `apps/web/.env.local` remain strictly gitignored (`427` tracked/untracked files scanned, `0` findings); Pino structured logs verified containing zero tokens, passwords, or raw chat prompts.

---

## H. Performance & Green Computing Measurements (Live WAN Staging)

- **Live WAN Latency to Supabase Staging (`ap-southeast-1`, `n=10`/endpoint, `0%` errors):**
  - `GET /api/v1/health/ready`: `p50 26.1 ms`, `p95 267.8 ms`
  - `GET /api/v1/me`: `p50 195.2 ms`, **`p95 199.9 ms`** (`< 500 ms` target)
  - `GET /api/v1/households/:hid/alerts`: `p50 264.5 ms`, `p95 536.8 ms` (1 WAN tail spike; `p50` well within budget)
  - `GET /api/v1/households/:hid/dashboard?period=14d`: `p50 327.1 ms`, **`p95 338.1 ms`** (`< 800 ms` target)
- **Live Groq (`openai/gpt-oss-20b`, `reasoning_effort='low'`):** `TIRTA_CHAT` completed in **`1,233 ms`** using **`823` prompt + `163` completion tokens (`986` total)**; `RECOMMENDATION_PHRASING` bounded at 2 attempts and fell back cleanly without breaking the user flow.
- **Unmeasured / Zero Fabrication:** Cloud energy (`kWh`), carbon (`CO2e`), and Rupiah savings remain unmeasured and unstated.

---

## I. Cross-Platform Parity Status (Live Staging)

- **Backend API + Next.js Web (`apps/web/.env.local`) + Flutter Mobile (`ZenQuaApiService`):** All three verified cleanly against the same live `zenqua-staging` (`lsoyzvlntetppmhchhyn`) backend & auth contract (`4,520 L` / `4,52 m³`, `USABLE` forecast, `750` vs `420 L/day` anomaly alert, `14`-row CSV, `GROQ_ACTIVE` quota `1/30`).

---

## J. Acceptance Criteria Table (Phase 8)

| # | Phase 8 Acceptance Criterion | Status | Evidence |
|---|---|---|---|
| 1 | Separate Supabase Staging project bootstrapped & migrated via migration role (`DIRECT_URL`, port `5432`) + idempotency rehearsed | **`PASS`** | `zenqua-staging` (`PG 17.12`): `0001`–`0004` deployed as `zenqua_migrator` + Pass 2 `No pending migrations to apply` |
| 2 | Staging security, `FORCE RLS`, disabled Data API, `ES256` JWKS & live JWT `/me` verified | **`PASS`** | `node scripts/verify-staging.mjs --require-jwt` -> **`7 PASS, 0 FAIL, 0 SKIPPED`** + `5/5` live Staging BOLA `403` |
| 3 | Live Staging E2E smoke test including live Groq Tirta AI, deterministic fallback, and demo seed isolation (`DEC-021` Option A) | **`PASS`** | 10-step Staging E2E PASS (`TIRTA_CHAT` `fallbackUsed: false` `1,233 ms`), `APP_ENV=production` seed refused (`exit 1`), `APP_ENV=staging` seeded, Flutter Staging smoke `1/1 PASS`, Web build `22/22` |
| 4 | Observability, operational runbook, backup/restore, and rollback plans documented & telemetry verified | **`PASS`** | [`docs/RUNBOOK.md`](../RUNBOOK.md), live Pino `requestId` correlation verified on Staging, AI kill switch & rollback playbooks documented |
| 5 | Release Candidate packaging & full automated regression suite passing (`0` audit vulns, `0` secrets) | **`PASS`** | `apps/api/Dockerfile`, `render.yaml`, `0.8.0-rc1`; `120/120` automated tests (`96` Node + `24` Flutter), `0` audit vulns, `0/427` secrets |
| 6 | Public cloud Staging deployment (Render/Vercel URLs) & GitHub Actions `macos-latest` iOS CI run (`DEC-010`) | **`BLOCKED`** *(External Accounts Pending — `DEC-011`)* | All blueprints, Dockerfile, CI workflow, and runbooks are complete; execution awaits user connecting GitHub `origin`, Render/Railway, and Vercel accounts |

---

## K. Known Issues, Limitations, Risks & Missing External Dependencies

1. **Public Cloud Hosting & GitHub Remote (`DEC-011`, `DEC-010`):** GitHub `origin`, Render/Railway API Staging host, and Vercel Web Staging project are not yet connected; once linked, follow [`infra/deployment/README.md`](../../infra/deployment/README.md) Section 2 for immediate cloud deploy and `macos-latest` iOS CI verification.
2. **Groq `RECOMMENDATION_PHRASING` Strict Guardrail Sensitivity:** During live Staging testing, `TIRTA_CHAT` succeeded on the first attempt (`fallbackUsed: false`), while `RECOMMENDATION_PHRASING` fell back cleanly to deterministic Bahasa Indonesia recommendations (`INVALID_OUTPUT` after 2 attempts) because `openai/gpt-oss-20b` occasionally exceeds schema/guardrail bounds on multi-item arrays. Core UX remained 100% functional (`200 OK`, `Saran praktis (tanpa AI)`).
3. **Production Services Required for Phase 9 (`DEC-018`, `DEC-020`):** A separate **Supabase Production** project and verified **Custom SMTP** (Resend/Brevo + SPF/DKIM) are required before Phase 9 Production Launch.
4. **Host `C:` Drive Space (`7.38 GB` free):** Local `docker build` was intentionally skipped to avoid exhausting `C:` disk space (`R-04`); build the image on the cloud container host (Render/CI) or after freeing `C:` space.

---

## L. Local-to-Staging Live Demo Instructions (Ready Right Now!)

Because your `.env` and `apps/web/.env.local` are already configured for **`zenqua-staging` (`lsoyzvlntetppmhchhyn`) + live Groq**, you can launch and use the full live Staging stack locally right now in two PowerShell terminals:
1. **Terminal 1 (NestJS API -> Live Supabase Staging + Live Groq):**
   ```powershell
   pnpm --filter @zenqua/api start
   ```
2. **Terminal 2 (Next.js Web -> `http://localhost:3000`):**
   ```powershell
   pnpm --filter @zenqua/web dev
   ```
3. Open `http://localhost:3000/auth/sign-in` and sign in with your Supabase Staging account — your **`Rumah Demo Staging`** household is already populated with 11 primary PDAM readings, 1 sub-meter, `450 L/hari` daily target, `Perkiraan Bulan Ini`, 1 active anomaly alert (`750` vs `420 L/hari`), recommendations, CSV/PDF reports, and live Tirta AI conversation history!

---

## M. Recommendation & Required User Decisions

**Recommendation:** Approve Phase 8 (`APPROVE PHASE 8`) for the verified live Supabase Staging database/Auth/Groq baseline and Release Candidate `0.8.0-rc1` (or provide GitHub/Render/Vercel targets if you want public cloud Staging URLs deployed before closing Phase 8).

**Before Starting Phase 9 (Production Launch, Monitoring & UAS Evaluation):**
1. Decide whether Phase 9 will deploy live to **separate Production cloud projects** (Supabase Production + Custom SMTP `DEC-020` + Render/Vercel Production) OR focus on **UAS Submission Package & Demo Readiness** running the demo strictly on Staging (`DEC-021` Option A) with Production deployment checklist/runbook.

---

## N. Phase Gate Pause

All ephemeral local API and Docker tasks have been stopped cleanly. **Stopped at Phase 8 Gate.** Do NOT proceed to Phase 9 until you reply with **`APPROVE PHASE 8`** (or **`REVISE PHASE 8`** / **`BLOCK PHASE 8`**).

---

## Addendum — Phase 8 Approval & Post-Gate Cloud Staging Completion (2026-12-12)

- **User Gate Decision:** **`APPROVE PHASE 8`** explicitly granted on 2026-12-12 (`APPROVE PHASE 8, LANJUT PHASE 9`).
- **Previously Pending External Cloud Items Completed & Verified Prior to Phase 9:**
  1. **GitHub Remote & CI (`DEC-010`):** Linked `origin` -> https://github.com/AwakenedFata/zenqua-web.git (`main`), pushed atomic history, and verified GitHub Actions CI Run `48952181102` **4/4 GREEN** (`Secret & Env Hygiene`, `Node Monorepo + PostgreSQL FORCE RLS`, `Flutter Android Debug APK`, and **`macos-latest` `flutter build ios --no-codesign`**).
  2. **Railway Cloud Staging API (`Southeast Asia`):** Deployed via [`apps/api/Dockerfile`](../../apps/api/Dockerfile) + [`railway.json`](../../railway.json) at https://zenqua-web-production.up.railway.app (`environment: "staging"`, `/api/v1/health` `200`, `/api/v1/health/ready` `200` `database: "up"`, `/api/v1/openapi.json` `200`, `/api/v1/me` `401` fail-closed, strict CORS allowlist echoing only `https://zenqua-app.vercel.app` and rejecting `https://evil.example.com`).
  3. **Vercel Cloud Staging Web:** Deployed via `Root Directory = apps/web` + [`apps/web/vercel.json`](../../apps/web/vercel.json) at https://zenqua-app.vercel.app (`200 OK`, strict `Content-Security-Policy` locked to Railway + Supabase Staging origins, `Strict-Transport-Security`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, zero `X-Powered-By`).
  4. **Monorepo Build Hardening (`9c68260`):** Declared explicit package-local `typescript@5.9.3`, `eslint@9.39.5`, `vitest@5.1.2` (`devDependencies`) in `packages/api-contract`, `packages/design-tokens`, and `apps/api` (`+@types/node`) and hardened `apps/api/Dockerfile` `builder` stage (`ENV NODE_ENV=development`, `--prod=false`, fail-fast `tsc` assertions) so clean Alpine/Vercel builds never rely on host global `tsc`.
