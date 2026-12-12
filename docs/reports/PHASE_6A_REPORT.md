# ZenQua — Phase 6A Report (Water Intelligence Engine & Reports — Without Groq)

---

## A. Phase Metadata

- **Phase:** Phase 6A — Water Intelligence Engine & Reports *(Split from Phase 6 per approved `DEC-025` Option A — executed before Phase 4/5 with zero Groq dependency)*
- **Objective:** Deliver the complete deterministic server-side water intelligence layer on top of the Phase 3 backend: BigInt decimal-safe cumulative interval calculator, non-overlapping household meter aggregation (`DEC-016`), daily analytics labeled `Catatan Langsung` vs. `Perkiraan Harian`, independent household monthly forecast (`forecast_sufficiency_status`), per-meter statistical median anomaly detection (`anomaly_baseline_status`) with immutable Evidence Snapshots (`Rincian Perbandingan`) and empirical `DEC-014` calibration sweep, automatic reading-time alert persistence, deterministic rule-based recommendations + feedback (`RULES_ONLY`, zero Groq), printable `Laporan Pemakaian Air` summary, and security-gated CSV export (`DEC-012`), plus OpenAPI 3.1, Postman, and full PostgreSQL RLS/BOLA integration verification.
- **Status:** **APPROVED BY USER (2026-12-09)** *(Authorized via `APPROVE PHASE 6A RUN PHASE 4`)*
- **Git Branch / Commit:** `main` (unborn — 0 local commits; no remote configured per `DEC-011`; `.env` strictly gitignored)
- **Date:** 2026-12-09
- **Operative PRD & Decision Basis:** [`docs/PRD.md`](../PRD.md) · [`docs/DECISIONS.md`](../DECISIONS.md) (`DEC-009`, `DEC-012`, `DEC-013`, `DEC-014`, `DEC-016`, `DEC-019`, `DEC-025`)

---

## B. Summary of Completed vs. Deferred Scope

### Completed in Phase 6A (Zero Groq / Zero LLM Dependency)
1. **Pure Deterministic Water Intelligence Engines (`apps/api/src/modules/intelligence/engines/`):**
   - [`timezone.util.ts`](../../apps/api/src/modules/intelligence/engines/timezone.util.ts): Zero-dependency `Intl.DateTimeFormat` IANA timezone day-bound and period-window helpers (`7d`, `14d`, `30d`, `this_month`, `last_month`).
   - [`consumption.engine.ts`](../../apps/api/src/modules/intelligence/engines/consumption.engine.ts): BigInt decimal-safe cumulative interval calculator breaking cleanly at `METER_REPLACED`/`SUSPECT_RESET` (`DEC-009`), non-overlapping household aggregation excluding `contributesToHouseholdTotal = false` (`Meteran Tambahan`, `DEC-016`), honest **`Catatan Langsung`** (`<= 30h`) vs. **`Perkiraan Harian`** (multi-day proportional allocation) labeling, exact day-by-day effective-dated target sum (`DEC-014`), exact union-span calculation across simultaneous contributing meters, and prior-period comparison.
   - [`forecast.engine.ts`](../../apps/api/src/modules/intelligence/engines/forecast.engine.ts): Independent `forecast_sufficiency_status` (`INSUFFICIENT` returning `projectedTotalLiters = null` / `Perkiraan Belum Tersedia`, `LOW_CONFIDENCE` / `Perkiraan Awal`, `USABLE` / `Perkiraan Bulan Ini`) strictly decoupled from per-meter anomaly detection's 7-interval rule (`DEC-014`).
   - [`anomaly.engine.ts`](../../apps/api/src/modules/intelligence/engines/anomaly.engine.ts) & [`anomaly-calibration.benchmark.test.ts`](../../apps/api/src/modules/intelligence/engines/anomaly-calibration.benchmark.test.ts): Per-meter statistical median baseline (`>= 7` post-reset valid intervals, candidate spike excluded from its own median), empirical 24-fixture sensitivity sweep calibrating `ANOMALY_MIN_ABSOLUTE_DELTA_LPD = 100 L/day` (`TP=10, FP=0, TN=14, FN=0, F1=1.000`), immutable `evidenceSnapshot` (`Rincian Perbandingan`), and strict non-diagnostic Bahasa Indonesia copy (`Pemakaian Lebih Tinggi dari Biasanya` · `Pemakaian tidak biasa (kemungkinan anomali)` · `"bukan pasti pipa bocor"`).
   - [`recommendations.engine.ts`](../../apps/api/src/modules/intelligence/engines/recommendations.engine.ts): Deterministic rule-based recommendations (`RULES_ONLY`, `Saran praktis (tanpa AI)`) separating `Dari Catatan Rumah Anda` vs. `Panduan Umum` with zero fabricated `%` savings, Rupiah costs, or vendor names.
   - [`csv.util.ts`](../../apps/api/src/modules/intelligence/engines/csv.util.ts): Security-hardened RFC 4180 CSV builder neutralizing spreadsheet formula injection (`=`, `+`, `-`, `@`, `\t`, `\r` including after leading whitespace) and enforcing max-row caps (`DEC-012`).
2. **NestJS Domain Modules, Reading Hook & 10 New `/api/v1` Endpoints (Total 38 Endpoints):**
   - [`WaterIntelligenceService`](../../apps/api/src/modules/intelligence/water-intelligence.service.ts) & [`EndpointRateLimitService`](../../apps/api/src/modules/intelligence/endpoint-rate-limit.service.ts): All queries execute strictly through `TenantDbService.withHouseholdContext` (`zenqua_app_runtime` `NOBYPASSRLS`, zero global `PrismaClient` bypass), using bounded parallel `Promise.all` fetches, narrow `select` projections, and a 6-hour explicit TTL cache on `ACTIVE` `RULES` recommendations (invalidated cleanly inside `tx` on new reading or target).
   - [`AnalyticsController`](../../apps/api/src/modules/analytics/analytics.controller.ts): `GET /households/:hid/dashboard`, `GET /households/:hid/analytics`.
   - [`AlertsController`](../../apps/api/src/modules/alerts/alerts.controller.ts): `GET /households/:hid/anomalies/baselines`, `GET /households/:hid/alerts`, `PATCH /households/:hid/alerts/:aid` (audit logged).
   - [`RecommendationsController`](../../apps/api/src/modules/recommendations/recommendations.controller.ts): `GET /households/:hid/recommendations`, `POST .../refresh` (rate limited), `PATCH .../:recId/feedback` (`HELPFUL`/`NOT_HELPFUL`/`COMPLETED`, audit logged).
   - [`ReportsController`](../../apps/api/src/modules/reports/reports.controller.ts): `GET /households/:hid/reports/summary` (`Laporan Pemakaian Air`) & conditional `GET /households/:hid/reports/export.csv` (`DEC-012`: RBAC/RLS, per-user rate limit `429` + `Retry-After`, 365-day & 5,000-row caps, formula neutralization, `X-Content-Type-Options: nosniff`, `REPORT_CSV_EXPORTED` audit log).
   - [`ReadingsController`](../../apps/api/src/modules/readings/readings.controller.ts): Evaluates per-meter anomaly inside the same reading-creation transaction, idempotently persists immutable `Alert` + `ANOMALY_ALERT_CREATED` audit event, and returns backwards-compatible `anomalyEvaluation` & `triggeredAlert` fields.
3. **Contract, Postman & Documentation Sync:**
   - Expanded [`packages/api-contract/openapi.yaml`](../../packages/api-contract/openapi.yaml) (`0.4.0-phase6a`, `38` endpoints) + [`packages/api-contract/src/index.test.ts`](../../packages/api-contract/src/index.test.ts).
   - Expanded [`docs/api/zenqua-v1.postman_collection.json`](../api/zenqua-v1.postman_collection.json) to **`38/38` endpoints** (`MISSING=[]`, `EXTRA=[]`).
   - Updated [`docs/API.md`](../API.md), [`docs/ARCHITECTURE.md`](../ARCHITECTURE.md), [`docs/TESTING.md`](../TESTING.md) (including full 24-fixture calibration table), [`docs/SECURITY.md`](../SECURITY.md), [`.env.example`](../../.env.example), and [`docs/PHASE_STATUS.md`](../PHASE_STATUS.md).
   - Zero new Prisma schema migrations required — all 13 Phase 3 tables and `ENABLE + FORCE RLS` policies remained completely intact and green!

### Intentionally Deferred per `DEC-025`
- Next.js Web 18-screen UI wired to Phase 3 + Phase 6A real API -> **Phase 4** (Next)
- Flutter Android/iOS 18-screen UI wired to Phase 3 + Phase 6A real API -> **Phase 5**
- Server-side Groq AI gateway, Tirta AI chat, quotas, failure-mode fallback tests, `ai_usage_logs`, and Screen 18 `Efisiensi & AI` quota endpoint (`DEC-023`) -> **Phase 6B** (After Phase 5)

---

## C. Files / Modules Created or Changed

- **Intelligence Engines & Tests:** `apps/api/src/modules/intelligence/engines/{timezone.util.ts,consumption.engine.ts,consumption.engine.test.ts,forecast.engine.ts,forecast.engine.test.ts,anomaly.engine.ts,anomaly-calibration.benchmark.test.ts,csv.util.ts,csv.util.test.ts,recommendations.engine.ts,recommendations.engine.test.ts}`
- **NestJS Services, Controllers & Modules:** `apps/api/src/modules/intelligence/{water-intelligence.service.ts,endpoint-rate-limit.service.ts,intelligence.module.ts,water-intelligence.integration.test.ts}`, `apps/api/src/modules/analytics/{analytics.controller.ts,analytics.module.ts}`, `apps/api/src/modules/alerts/{alerts.controller.ts,alerts.module.ts}`, `apps/api/src/modules/recommendations/{recommendations.controller.ts,recommendations.module.ts}`, `apps/api/src/modules/reports/{reports.controller.ts,reports.module.ts}`
- **Updated Core Wiring & Filters:** [`apps/api/src/config/env.schema.ts`](../../apps/api/src/config/env.schema.ts), [`apps/api/src/common/filters/http-exception.filter.ts`](../../apps/api/src/common/filters/http-exception.filter.ts), [`apps/api/src/modules/readings/readings.controller.ts`](../../apps/api/src/modules/readings/readings.controller.ts), [`apps/api/src/modules/readings/readings.module.ts`](../../apps/api/src/modules/readings/readings.module.ts), [`apps/api/src/modules/goals/goals.controller.ts`](../../apps/api/src/modules/goals/goals.controller.ts), [`apps/api/src/app.module.ts`](../../apps/api/src/app.module.ts)
- **Contract, Env & Docs:** [`packages/api-contract/openapi.yaml`](../../packages/api-contract/openapi.yaml), [`packages/api-contract/src/index.test.ts`](../../packages/api-contract/src/index.test.ts), [`docs/api/zenqua-v1.postman_collection.json`](../api/zenqua-v1.postman_collection.json), [`.env.example`](../../.env.example), [`docs/API.md`](../API.md), [`docs/ARCHITECTURE.md`](../ARCHITECTURE.md), [`docs/TESTING.md`](../TESTING.md), [`docs/SECURITY.md`](../SECURITY.md), [`docs/PHASE_STATUS.md`](../PHASE_STATUS.md), [`docs/reports/PHASE_6A_REPORT.md`](PHASE_6A_REPORT.md)

---

## D. Architecture & Calibration Decisions Implemented

- Implemented approved `DEC-009`, `DEC-012`, `DEC-013`, `DEC-014`, `DEC-016`, `DEC-019`, and `DEC-025` (Option A) with zero unapproved scope additions and zero new database migrations.
- **Empirical `DEC-014` Anomaly Threshold Calibration (`anomaly-calibration.benchmark.test.ts`, 24 residential fixtures):**

| `minAbsoluteDeltaLpd` (L/day) | TP | FP | TN | FN | Precision | Recall | F1 |
|---:|---:|---:|---:|---:|---:|---:|---:|
| `25` | 10 | 6 | 8 | 0 | `0.625` | `1.000` | `0.769` |
| `50` | 10 | 3 | 11 | 0 | `0.769` | `1.000` | `0.870` |
| `75` | 10 | 2 | 12 | 0 | `0.833` | `1.000` | `0.909` |
| **`100` *(Selected Default)*** | **10** | **0** | **14** | **0** | **`1.000`** | **`1.000`** | **`1.000`** |
| `120` | 10 | 0 | 14 | 0 | `1.000` | `1.000` | `1.000` |
| `150` | 8 | 0 | 14 | 2 | `1.000` | `0.800` | `0.889` |
| `200` | 7 | 0 | 14 | 3 | `1.000` | `0.700` | `0.824` |

`100 L/day` sits cleanly in the middle of the separation margin (`+80 L/day` worst low-flow jitter vs. `+120 L/day` smallest genuine low-flow spike) and remains configurable via `ANOMALY_MIN_ABSOLUTE_DELTA_LPD`.

---

## E. Skills Used and Verification Evidence (`SKILLS.md` Section 7)

| Skill / Tool | Status | Actual file/path or invocation | Workflow steps followed | Evidence / output | Limitation |
|---|---|---|---|---|---|
| `using-agent-skills` & `planning-and-task-breakdown` | **USED** | `C:\Users\stron\.gemini\config\plugins\agent-skills\skills\{using-agent-skills,planning-and-task-breakdown}\SKILL.md` (`v0.6.19`) | Routed Phase 6A strictly to `SKILLS.md` Section 5 backend/intelligence minimum set; decomposed into 7 verifiable vertical slices | Excluded Impeccable, Chrome DevTools & Apple HIG (no UI built in Phase 6A) | None |
| `test-driven-development` & `incremental-implementation` | **USED** | `C:\Users\stron\.gemini\config\plugins\agent-skills\skills\{test-driven-development,incremental-implementation}\SKILL.md` (`v0.6.19`) | Wrote failing engine tests first (observed genuine RED `TDD_RED_EXIT=1`), implemented engines to GREEN, caught overlapping multi-meter union-span edge case & median assertion mismatch during TDD, then wired NestJS endpoints & full PostgreSQL integration suite | `65/65` Node tests PASS (`56/56` API tests across 16 files in `5.77s`) | None |
| `api-and-interface-design` | **USED** | `C:\Users\stron\.gemini\config\plugins\agent-skills\skills\api-and-interface-design\SKILL.md` (`v0.6.19`) | Kept single error envelope, `Retry-After` on `429`, strict Zod query/body schemas, pagination metadata, and exact OpenAPI 3.1 / Postman parity | `38/38` OpenAPI & Postman endpoints verified (`MISSING=[]`, `EXTRA=[]`) | Web/Mobile client codegen happens in Phases 4 & 5 |
| `security-and-hardening` | **USED** | `C:\Users\stron\.gemini\config\plugins\agent-skills\skills\security-and-hardening\SKILL.md` (`v0.6.19`) | Enforced `DEC-012` CSV formula-injection neutralization, date/row bounds, per-user rate limit (`429 Retry-After`), `X-Content-Type-Options: nosniff`, audit logging, and 10/10 cross-household BOLA probes (`403`) across all Phase 6A endpoints | `water-intelligence.integration.test.ts` PASS; `pnpm audit:deps` `0` vulns; `check-secrets.mjs` `0` findings | Live Supabase Staging verification awaits `DEC-011` `.env` |
| `performance-optimization` & `observability-and-instrumentation` | **USED** | `C:\Users\stron\.gemini\config\plugins\agent-skills\skills\{performance-optimization,observability-and-instrumentation}\SKILL.md` (`v0.6.19`) | Parallel `Promise.all` DB queries inside `tx`, bounded lookback (`take: 60` per-meter anomaly check), narrow `select` projections (zero `SELECT *`, zero N+1), 6h explicit TTL cache on `RULES` recommendations, structured Pino `anomaly_alert_triggered` log event | Full 56-test API suite incl. live Postgres completes in `5.77s`; `cacheHit: true` proven in `P6A-4` | Staging load benchmark (`k6` p95 < 800ms) runs in Phase 7 |
| `documentation-and-adrs` & `code-review-and-quality` | **USED** | `C:\Users\stron\.gemini\config\plugins\agent-skills\skills\{documentation-and-adrs,code-review-and-quality}\SKILL.md` (`v0.6.19`) | Synchronized `docs/API.md`, `docs/ARCHITECTURE.md`, `docs/TESTING.md`, `docs/SECURITY.md`, `.env.example`, `PHASE_STATUS.md`, and audited all markdown links | `0` lint/format/typecheck/build issues; `0` broken markdown links | None |
| **Impeccable / Apple HIG / Chrome DevTools** | **NOT RELEVANT** | N/A in Phase 6A | Backend deterministic intelligence phase only (zero UI changes) | N/A | Resumes in Phases 4 & 5 |

- **Specialist Subagents / Personas:** None invoked in Phase 6A.
- **Non-fabrication statement:** No skill usage, calibration metric, test output, BOLA probe, CSV sanitization result, or audit check in this report was fabricated.

---

## F. Tests and Checks Executed

| Check | Exact Command | Result | Evidence |
|---|---|---|---|
| **Formatting, Lint, Build, Typecheck** | `pnpm format:check; pnpm lint; pnpm build; pnpm typecheck` | **PASS** | `FORMAT_EXIT=0`, `LINT_EXIT=0`, `BUILD_EXIT=0`, `TYPECHECK_EXIT=0` across all 5 Node workspace projects |
| **PostgreSQL Migrations (`zenqua_test`)** | `prisma migrate deploy` on `localhost:5433/zenqua_test` | **PASS** | `3 migrations found ... No pending migrations to apply` (`MIGRATE_TEST_EXIT=0`) |
| **Full Monorepo Node Test Suite** | `pnpm test` | **PASS (`65/65`)** | `packages/design-tokens` (2/2), `packages/api-contract` (2/2), `apps/web` (5/5), `apps/api` (**56/56** across 16 files in `5.77s`: Phase 6A engines 17/17 + Phase 6A PostgreSQL integration 4/4 + Phase 3 Groups A–D 20/20 + JWKS/Volume/Env/Filter/Health/DB 15/15) (`FULL_TEST_EXIT=0`) |
| **OpenAPI vs. Postman Parity Check** | Inline Node diff of `openapi.yaml` vs `zenqua-v1.postman_collection.json` | **PASS (`38/38`)** | `POSTMAN=38 OPENAPI=38 MISSING=[] EXTRA=[]` |
| **Dependency Security Audit** | `pnpm audit:deps` | **PASS** | `No known vulnerabilities found` (`AUDIT_EXIT=0`) |
| **Secret Hygiene Scan** | `node scripts/check-secrets.mjs` | **PASS** | `301` workspace files scanned, `0` findings (`SECRETS_EXIT=0`) |
| **Markdown Link Integrity Audit** | `node '.../scratch/phase2_links.mjs'` | **PASS** | `28` markdown files audited, `411` relative links checked, `0` broken (`LINKS_EXIT=0`) |

---

## G. Security Review Findings & Remediation

| Finding Caught During Phase 6A | Severity | Status | Remediation |
|---|---|---|---|
| **Multi-meter overlapping 24h window span calculation** | Medium (Calculation Correctness) | **FIXED** | Caught via critical self-review of `allocateIntervalsToDateRange`: summing raw overlaps across 2 simultaneous meters would divide by 2 days instead of 1 day. Replaced with exact `O(n log n)` interval union merging and locked with dedicated unit test. |
| **Missing `Retry-After` & Zod `details` forwarding on `429`/`422` in `SafeHttpExceptionFilter`** | Low/Medium | **FIXED** | Updated `SafeHttpExceptionFilter` to forward `Retry-After` HTTP header on `429` (`RATE_LIMIT_EXCEEDED`) and structured `details` arrays cleanly; verified live in `P6A-3`. |
| **CSV Formula Injection & Resource Exhaustion (`DEC-012`)** | High | **VERIFIED MITIGATED** | Neutralized `=`, `+`, `-`, `@`, `\t`, `\r` (including leading whitespace), enforced `<= 365` days, `<= 5,000` rows, `429 Retry-After` rate limit, `X-Content-Type-Options: nosniff`, and `REPORT_CSV_EXPORTED` audit log; proven in `csv.util.test.ts` & `P6A-3`. |
| **Cross-Household BOLA/IDOR on 10 new endpoints (`DEC-013`)** | Critical | **VERIFIED MITIGATED** | All 10 Phase 6A endpoints execute strictly inside `TenantDbService.withHouseholdContext`; `P6A-4` proves `10/10` cross-household probes return `403`. |

---

## H. Performance & Green Computing Measurements

- **Measured in Phase 6A:**
  - Zero new npm runtime dependencies added (`0 KB` added dependency footprint; timezone math uses built-in `Intl.DateTimeFormat`, CSV uses pure 35-line `csv.util.ts`).
  - All Phase 6A DB reads use explicit narrow `select` projections, bounded lookbacks (`take: 60` for per-meter anomaly check), and parallel `Promise.all` inside `tx` (zero N+1 queries).
  - Explicit 6-hour TTL cache on `ACTIVE` `RULES` recommendations verified via `cacheHit: true` in `P6A-4`, avoiding redundant recomputation on repeat Dashboard/Recommendation loads.
  - Full 56-test `apps/api` suite (including real PostgreSQL RLS, ES256 JWKS, 24-fixture calibration sweep, and 10 BOLA probes) completes in **`5.77s`**.
- **Not measured yet:** Staging p95 latency under 100 VUs load profile (`k6` in Phase 7).

---

## I. Cross-Platform Parity Status

- All Phase 3 + Phase 6A endpoints (`38` total) are live, contract-verified (`openapi.yaml`), and ready as the single source of truth for **Phase 4 (Next.js Web)** and **Phase 5 (Flutter Mobile)**. Client parity rows in [`docs/platform-parity.md`](../platform-parity.md) stay honestly marked `NOT STARTED` until Phases 4 & 5 UI implementation.

---

## J. Acceptance Criteria Table (`DEC-025` Phase 6A Scope)

| # | Phase 6A Acceptance Criterion | Status | Evidence |
|---|---|---|---|
| **AC-6A.1** | Cumulative interval calculator (`DEC-009`), reset boundary breaks, and non-overlapping household aggregation (`DEC-016`) implemented & tested | **PASS** | `consumption.engine.test.ts` (6/6) + `P6A-1` (sub-meter excluded from totals, visible in per-meter breakdown) |
| **AC-6A.2** | Daily analytics clearly distinguish `Catatan Langsung` (`MEASURED`) vs. `Perkiraan Harian` (`ESTIMATED`) & effective-dated daily targets (`DEC-014`) | **PASS** | `consumption.engine.test.ts` + `GET /dashboard` & `GET /analytics` (`P6A-1`) |
| **AC-6A.3** | Independent `forecast_sufficiency_status` (`INSUFFICIENT` -> `null`, `LOW_CONFIDENCE`, `USABLE`) decoupled from 7-interval anomaly rule | **PASS** | `forecast.engine.test.ts` (3/3) + `P6A-1` (`LOW_CONFIDENCE` forecast while meter is `3/7` `INSUFFICIENT_BASELINE`) |
| **AC-6A.4** | Per-meter anomaly detection (`>= 7` post-reset intervals), empirical `DEC-014` calibration (`minAbsoluteDeltaLpd`), immutable `evidenceSnapshot`, non-diagnostic copy & alert endpoints | **PASS** | `anomaly-calibration.benchmark.test.ts` (`24` fixtures -> `100 L/day`, `F1=1.000`) + `P6A-2` (`POST /readings` creates immutable `Alert`, `GET/PATCH /alerts`, `GET /anomalies/baselines`) |
| **AC-6A.5** | Deterministic rule-based recommendation candidates + TTL cache + feedback (zero Groq) | **PASS** | `recommendations.engine.test.ts` (2/2) + `P6A-4` (`RULES_ONLY`, `cacheHit: true`, refresh, `COMPLETED` feedback) |
| **AC-6A.6** | Printable `Laporan Pemakaian Air` summary & security-gated CSV export (`DEC-012`: RBAC, `429 Retry-After`, bounds, formula sanitization, audit log) | **PASS** | `csv.util.test.ts` (3/3) + `P6A-3` (`=CMD("calc")` neutralized, `422` >365d, `429 Retry-After`) |
| **AC-6A.7** | Zero cross-household leakage (RLS/BOLA) & OpenAPI/Postman parity | **PASS** | `P6A-4` (`10/10` BOLA probes `403`), Groups A–D (`20/20`), `38/38` OpenAPI & Postman match |

---

## K. Known Issues, Limitations, Risks & Missing External Dependencies

1. **In-Memory Sliding-Window Rate Limiter (`EndpointRateLimitService`):** Appropriate for single-replica MVP per `AGENTS.md` Section 7 (`"Add Redis only when multi-replica topology requires it"`); multi-replica production deployments would swap the backing store to Redis.
2. **Groq AI Gateway & Tirta AI Chat:** Intentionally excluded from Phase 6A per `DEC-025` (`AI_ENABLED=false`); scheduled for **Phase 6B** after Phases 4 & 5.
3. **External Credentials (`DEC-011`):** Live Supabase Staging verification (`scripts/verify-staging.mjs`) and remote GitHub Actions CI run await provisioned Staging `.env` and GitHub remote.

---

## L. Local Verification Commands

```powershell
pnpm db:up
pnpm format:check; pnpm lint; pnpm build; pnpm typecheck; pnpm test; pnpm audit:deps
node scripts/check-secrets.mjs
```

---

## M. Recommendation

- **Recommendation:** **Approve Phase 6A (`APPROVE PHASE 6A`)** — the complete deterministic water intelligence backend, empirical `DEC-014` anomaly calibration (`100 L/day`, `F1=1.000`), rule-based recommendations, printable report summary, security-gated CSV export, OpenAPI 3.1 + Postman (`38/38`), and full live PostgreSQL + RLS + BOLA verification (`65/65` Node tests) are complete and verified. Next phase per `DEC-025` is **Phase 4 — Web Application (Next.js)** connecting directly to these real `/api/v1` endpoints with zero mocks.

---

## N. Final Gate Approval Status

- **Gate Decision:** **`APPROVED BY USER (2026-12-09)`** via **`APPROVE PHASE 6A RUN PHASE 4`**.
- **Next Phase:** Proceeding directly to **Phase 4 — Web Application (Next.js)** per `DEC-025`.
- **Pre-Phase-5 Patch Addendum (`K-1`, `K-2`, `K-3` — Approved by user after Phase 4, 2026-12-09):** Added `pg_advisory_xact_lock` on cold-cache recommendation refresh (`P6A-5` 4-way concurrency test PASS), updated partial-period `targetStatus`/`targetVarianceLiters` to compare measured usage against effective-dated measured-span target budget (`consumption.engine.test.ts`), switched Indonesian human-readable numbers in `forecast`/`recommendations`/`anomaly` strings to `id-ID` formatting (`740 L/hari`, `1,76x`, zero `"interval"` jargon), and added idempotent anomaly `Alert` seeding to `seed.ts` (verified `1` `OPEN` `MEDIUM` alert in `zenqua_local` across 2 seed runs). Full suite: **`76/76` Node tests PASS** (`apps/api` `58/58`).
