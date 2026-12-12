# ZenQua — Phase 3 Report (Backend, Database, Authentication & API Contract)

---

## A. Phase Metadata

- **Phase:** Phase 3 — Backend, Database, Authentication & API Contract
- **Objective:** Build the single authoritative NestJS + Prisma 7 + PostgreSQL backend data store, Supabase JWT/JWKS authentication, fail-closed transaction-scoped RLS isolation (`DEC-013`, `DEC-019`), core domain `/api/v1` CRUD endpoints (`users`, `households`, `members`, `invitations`, `meters`, `readings`, `goals`, `audit-logs`), published OpenAPI 3.1 contract + Postman collection, production-guarded local/demo seed, and full Groups A–D security/isolation verification suites.
- **Status:** **APPROVED BY USER — Revision 1 Complete (2026-12-09)** *(Stopped at Phase 3 Gate; Next phase is **Phase 6A** per `DEC-025` — NOT started, awaiting `RUN PHASE 6A`)*
- **Git Branch / Commit:** `main` (unborn — 0 local commits; no remote configured per `DEC-011`; `.env` strictly gitignored)
- **Date:** 2026-12-08
- **Operative PRD:** [`docs/PRD.md`](../PRD.md)

---

## B. Summary of Completed vs. Deferred Scope

### Completed in Phase 3
1. **Prisma 7.10.1 Full Domain Schema & Immutable Migrations (`DEC-009`, `DEC-013`, `DEC-014`, `DEC-015`, `DEC-016`, `DEC-019`):**
   - Defined all **13 core entities** in [`apps/api/prisma/schema.prisma`](../../apps/api/prisma/schema.prisma) (`profiles`, `households`, `household_members`, `household_invitations`, `water_meters`, `meter_readings`, `consumption_goals`, `alerts`, `recommendations`, `chat_sessions`, `chat_messages`, `ai_usage_logs`, `audit_logs`) using `UUID` PKs, `DECIMAL(14,3)` volumes, and targeted composite indexes.
   - Deployed 3 immutable SQL migrations as `zenqua_migrator` to both `zenqua_local` and `zenqua_test`:
     - `202612080001_init_domain_schema`: Full schema & constraints.
     - `202612080002_rls_policies_and_security_definer`: Revoked `PUBLIC`/`anon`/`authenticated` grants, least-privilege DML grants for `zenqua_app_runtime` (append-only `SELECT, INSERT` on `audit_logs`), `ENABLE` + `FORCE ROW LEVEL SECURITY` on all 13 tables, fail-closed bootstrap & tenant policies, and audited `SECURITY DEFINER` functions (`create_household_with_owner`, `accept_household_invitation`, anti-recursion predicates).
     - `202612080003_security_definer_owner_rls_policies`: Narrow `TO zenqua_migrator` `FORCE`-RLS policies strictly bound to `app_current_user_id()`, discovered via live Postgres execution so `FORCE ROW LEVEL SECURITY` remains enforced even inside `SECURITY DEFINER` without ever granting `BYPASSRLS`.
2. **Supabase Auth JWT/JWKS Verification & 8-Step Fail-Closed RLS Executor:**
   - Implemented [`JwtVerifierService`](../../apps/api/src/modules/auth/jwt-verifier.service.ts) (`jose@6.3.1` `createRemoteJWKSet` validating signature, `iss`, `aud`, `exp`, and RFC4122 UUID `sub`) + [`AuthGuard`](../../apps/api/src/modules/auth/auth.guard.ts).
   - Implemented [`TenantDbService`](../../apps/api/src/database/tenant-db.service.ts) enforcing the exact 8-step `DEC-013` sequence inside Prisma interactive transactions (`set_config(..., true)` parameterized, zero global `PrismaClient` bypass).
3. **Core `/api/v1` Domain Modules:**
   - `UsersModule` (`GET/PATCH /api/v1/me`)
   - `HouseholdsModule` & `InvitationsController` (`POST/GET /households`, `GET/PATCH /households/:id`, `GET/PATCH/DELETE /members` with `409 SOLE_OWNER_REQUIRED` guard & safe co-member `displayName` projection, `GET/POST/DELETE /invitations` with SHA-256 `token_hash` & explicit `[DEMO MODE — Email Not Sent]` per `DEC-012`, `POST /invitations/accept` via `DEC-019`)
   - `MetersModule` (`GET/POST/PATCH /meters`, `PATCH /meters/:id/status`, locking `sourceUnit` with `409 METER_UNIT_LOCKED` once readings exist, `contributesToHouseholdTotal` per `DEC-016`)
   - `ReadingsModule` (`POST /meters/:id/readings`, `GET/PATCH/DELETE /readings`: BigInt-scaled decimal-safe `1 m³ = 1,000 L` conversion with zero float drift, future/duplicate/unit-mismatch rejection, `422 RESET_CONFIRMATION_REQUIRED` & confirmed `METER_REPLACED` reset handling per `DEC-009`, cursor/page pagination)
   - `GoalsModule` (`GET/POST /goals`: effective-dated household daily target in household IANA timezone with immutable history per `DEC-014`)
   - `AuditModule` (`AuditService` writing inside same `tx` + `OWNER`-only paginated `GET /audit-logs`)
   - Rate limiting (`@fastify/rate-limit@11.3.0`) + structured Pino observability events (`auth_jwt_rejected`, `rls_bootstrap_denied`, `meter_reading_reset_confirmed`, `audit_event_recorded`).
4. **Published OpenAPI 3.1 Contract, Documentation & Client Collection:**
   - Expanded [`packages/api-contract/openapi.yaml`](../../packages/api-contract/openapi.yaml), live runtime endpoint `GET /api/v1/openapi.json` ([`OpenApiController`](../../apps/api/src/modules/openapi/openapi.controller.ts)), [`docs/API.md`](../API.md), [`docs/SECURITY.md`](../SECURITY.md), and importable Postman v2.1 collection [`docs/api/zenqua-v1.postman_collection.json`](../api/zenqua-v1.postman_collection.json).
5. **Production-Guarded Local/Demo Seed & Mandatory Groups A–D Verification:**
   - [`apps/api/prisma/seed.ts`](../../apps/api/prisma/seed.ts) verified refusing `APP_ENV=production` (`EXIT=1`) and idempotently seeding 2 demo households (`11` main readings = `10` intervals satisfying `R-07`, `4` sub-meter readings, `450 L/day` goal) strictly as `zenqua_app_runtime`.
   - Executed all 4 mandatory `DEC-013`/`DEC-019` test groups (**Groups A, B, C, D**) against real Docker PostgreSQL (`zenqua_test`) and a real ES256 JWKS server — **100% PASS (`44/44` Node tests)**!

### Intentionally Deferred to Later Phases
- Next.js Web 18-screen UI -> **Phase 4**
- Flutter Android/iOS 18-screen UI -> **Phase 5**
- Consumption interval analytics, forecasts, per-meter anomaly baseline engine & calibration, deterministic recommendations, CSV export, and Groq server-side Tirta AI -> **Phase 6**
- Live Supabase Staging project verification (Data API HTTP probe + live Staging Auth JWKS) -> awaiting provisioned Supabase Staging credentials (`DEC-011`, `DEC-018`).

---

## C. Files / Modules Created or Changed

- **Database & Migrations:** [`apps/api/prisma/schema.prisma`](../../apps/api/prisma/schema.prisma), `apps/api/prisma/migrations/{migration_lock.toml,202612080001_init_domain_schema/migration.sql,202612080002_rls_policies_and_security_definer/migration.sql,202612080003_security_definer_owner_rls_policies/migration.sql}`, [`apps/api/prisma/seed.ts`](../../apps/api/prisma/seed.ts)
- **Backend Auth, DB & Common:** `apps/api/src/config/env.schema.ts`, `apps/api/src/database/{database.service.ts,tenant-db.service.ts}`, `apps/api/src/common/{validation/zod.ts,volume/volume.util.ts,volume/volume.util.test.ts,pagination/pagination.util.ts}`, `apps/api/src/modules/auth/{jwt-verifier.service.ts,jwt-verifier.service.test.ts,auth.guard.ts,current-user.decorator.ts,auth.module.ts}`
- **Backend Domain Modules:** `apps/api/src/modules/{users,households,meters,readings,goals,audit,openapi}/*`, `apps/api/src/{app.module.ts,app.factory.ts}`, `apps/api/package.json`
- **Security & Isolation Suites (Groups A–D):** `apps/api/src/security/{rls-group-a-tenant-isolation,rls-group-b-bootstrap-and-non-bootstrap,rls-group-c-role-privileges,bola-idor-and-crud}.integration.test.ts`
- **Contract, CI & Documentation:** [`packages/api-contract/openapi.yaml`](../../packages/api-contract/openapi.yaml), `packages/api-contract/src/index.test.ts`, [`.github/workflows/ci.yml`](../../.github/workflows/ci.yml), [`docs/API.md`](../API.md), [`docs/api/zenqua-v1.postman_collection.json`](../api/zenqua-v1.postman_collection.json), [`docs/SECURITY.md`](../SECURITY.md), [`docs/TESTING.md`](../TESTING.md), [`docs/PHASE_STATUS.md`](../PHASE_STATUS.md), and [`docs/reports/PHASE_3_REPORT.md`](PHASE_3_REPORT.md)

---

## D. Architecture & Product Decisions Implemented

Implemented all Phase 3 approved decisions from [`docs/DECISIONS.md`](../DECISIONS.md): **`DEC-002`, `DEC-003`, `DEC-009`, `DEC-012`, `DEC-013`, `DEC-014`, `DEC-015`, `DEC-016`, `DEC-018`, `DEC-019`, `DEC-020`**. No new unapproved scope was added; open future proposals (`DEC-021`, `DEC-022`, `DEC-023`) remain `PROPOSED`.

---

## E. Skills Used and Verification Evidence (`SKILLS.md` Section 7)

| Skill / Tool | Status | Actual file/path or invocation | Workflow steps followed | Evidence / output | Limitation |
|---|---|---|---|---|---|
| `using-agent-skills` | **USED** | `C:\Users\stron\.gemini\config\plugins\agent-skills\skills\using-agent-skills\SKILL.md` (`v0.6.19`) | Routed Phase 3 strictly to `SKILLS.md` Section 5 minimum workflow set | Excluded Impeccable & Chrome DevTools (backend/DB phase only) | None |
| `api-and-interface-design` | **USED** | `C:\Users\stron\.gemini\config\plugins\agent-skills\skills\api-and-interface-design\SKILL.md` (`v0.6.19`, read in full 369 lines) | Applied contract-first OpenAPI 3.1, single error envelope, boundary Zod validation, plural REST paths, pagination metadata, safe DTO allowlists | `packages/api-contract/openapi.yaml`, `GET /api/v1/openapi.json`, `docs/API.md`, Postman collection | Full OpenAPI client codegen for Web/Mobile deferred to Phases 4 & 5 |
| `source-driven-development` | **USED** | `C:\Users\stron\.gemini\config\plugins\agent-skills\skills\source-driven-development\SKILL.md` (`v0.6.19`) | Verified Supabase asymmetric ES256 JWKS verification (`jose@6.3.1` `createRemoteJWKSet` + `iss`/`aud`/`sub`), `yaml@2.9.1`, `@fastify/rate-limit@11.3.0`, and Prisma `7.10.1` generated client path (`client.ts` / `enums.ts`) | Zero peer conflicts; real ES256 JWKS verification tested end-to-end | Live Supabase Staging JWKS probe awaits `DEC-011` credentials |
| `incremental-implementation` & `test-driven-development` | **USED** | `C:\Users\stron\.gemini\config\plugins\agent-skills\skills\{incremental-implementation,test-driven-development}\SKILL.md` (`v0.6.19`) | Verified each slice before advancing (schema/migrations -> JWKS auth -> CRUD -> seed -> Groups A–D); real Postgres tests caught `FORCE RLS` on `SECURITY DEFINER` owner (`Migration 0003`) & PowerShell UTF-8 BOM immediately | `44/44` Node tests PASS (`35/35` in `apps/api`) | None |
| `security-and-hardening` | **USED** | `C:\Users\stron\.gemini\config\plugins\agent-skills\skills\security-and-hardening\SKILL.md` (`v0.6.19`) | Mapped OWASP API Top 10 controls in `docs/SECURITY.md`; verified `ENABLE`+`FORCE RLS` on all 13 tables, `NOBYPASSRLS`, append-only `audit_logs`, SHA-256 `token_hash`, BOLA/BFLA tests, `pnpm audit`, and `check-secrets.mjs` | Groups A–D `100%` PASS; `0` audit vulns; `0` secret findings across `274` files | Supabase Data API HTTP probe awaits live Staging project (`DEC-011`) |
| `observability-and-instrumentation` | **USED** | `C:\Users\stron\.gemini\config\plugins\agent-skills\skills\observability-and-instrumentation\SKILL.md` (`v0.6.19`, read in full 238 lines) | Structured JSON events with stable names (`http_request_completed`, `auth_jwt_rejected`, `rls_bootstrap_denied`, `meter_reading_reset_confirmed`, `audit_event_recorded`), `entryPoint`, `requestId`, and strict PII/secret redaction | Verified across `logger.ts`, `app.factory.ts`, `audit.service.ts`, `tenant-db.service.ts` | Prometheus/OpenTelemetry metrics export deferred to Phase 8/9 |
| `documentation-and-adrs` & `code-review-and-quality` | **USED** | `C:\Users\stron\.gemini\config\plugins\agent-skills\skills\{documentation-and-adrs,code-review-and-quality}\SKILL.md` (`v0.6.19`) | Authored `docs/API.md`, `docs/SECURITY.md`, updated `docs/TESTING.md`, `.github/workflows/ci.yml`, `docs/PHASE_STATUS.md`, and audited all markdown links | All gates green, `0` lint/typecheck errors, `0` broken links | None |
| **Impeccable / Apple HIG / Chrome DevTools** | **NOT RELEVANT** | N/A in Phase 3 | Backend & database phase only per `SKILLS.md` Section 5 | N/A | Resumes in Phases 4 & 5 |

- **Specialist Subagents / Personas:** None invoked in Phase 3.
- **Non-fabrication statement:** No skill usage, SQL migration output, RLS test case, BOLA/BFLA probe, audit result, or build check in this report was fabricated.

---

## F. Tests and Checks Executed

| Check | Exact Command | Result | Evidence |
|---|---|---|---|
| **Prisma Validate & Deploy (Local & Test)** | `prisma validate` & `prisma migrate deploy` (both DBs) + `prisma generate` | **PASS** | 3 migrations applied cleanly to `zenqua_local` & `zenqua_test`; Prisma Client `7.10.1` generated (`MIGRATE_GEN_EXIT=0`, `PRISMA_EXIT=0`) |
| **Seed Production Guard & Idempotency** | `APP_ENV=production pnpm --filter @zenqua/api prisma:seed` -> `APP_ENV=local` (2x) | **PASS** | Refused `production` (`EXIT=1`); succeeded idempotently 2x on `local` (`EXIT=0`) |
| **Formatting, Lint, Build, Typecheck** | `pnpm format:check; pnpm lint; pnpm build; pnpm typecheck` | **PASS** | `FORMAT_EXIT=0`, `LINT_EXIT=0`, `BUILD_EXIT=0`, `TYPECHECK_EXIT=0` across all 5 Node workspace projects |
| **Unit + RLS Groups A–D + BOLA/IDOR** | `pnpm test` | **PASS (`44/44`)** | `packages/*` (4/4), `apps/web` (5/5), `apps/api` (35/35 across 10 files: Group A 6/6, Group B 7/7, Group C 3/3, Group D 4/4 incl. 11 BOLA & 8 BFLA probes, ES256 JWKS 2/2, Volume decimal 4/4, Env/Error/Health/DB 9/9) |
| **Dependency Security Audit** | `pnpm audit:deps` | **PASS** | `No known vulnerabilities found` (`AUDIT_EXIT=0`) |
| **Secret Hygiene Scan** | `node scripts/check-secrets.mjs` | **PASS** | `274` workspace files scanned, `0` findings (`SECRETS_EXIT=0`) |
| **Markdown Link Integrity Audit** | `node '.../scratch/phase2_links.mjs'` | **PASS** | `25` markdown files audited, `309` relative links checked, `0` broken (`LINKS_EXIT=0`) |

---

## G. Security Review Findings & Remediation

| Finding Caught During Phase 3 | Severity | Status | Remediation |
|---|---|---|---|
| **`FORCE ROW LEVEL SECURITY` blocked `zenqua_migrator`-owned `SECURITY DEFINER` inserts** | High (Functional/Security Design) | **FIXED CLEANLY** | Caught live on first seed execution. Added immutable `Migration 0003` defining narrow `TO zenqua_migrator` RLS policies strictly bound to `app_current_user_id()` (`created_by_user_id`, `user_id`, `accepted_by_user_id`, `actor_user_id`) — preserving `FORCE ROW LEVEL SECURITY` on all 13 tables and `NOBYPASSRLS` on both roles. |
| **PowerShell `Set-Content -Encoding UTF8` inserted UTF-8 BOM in Migration 0001** | Medium | **FIXED** | Stripped BOM via Node UTF-8 write; re-applied all 3 migrations cleanly on both `zenqua_local` and `zenqua_test`. |
| **Live Supabase Staging Data API HTTP Probe** | Info (External Dependency) | **OPEN (`DEC-011`)** | Verified `anon`/`authenticated` zero DB privileges locally (Group C3); live HTTP probe against Supabase Staging `/rest/v1/*` executes once Supabase Staging project is provisioned. |

---

## H. Performance & Green Computing Measurements

- **Measured in Phase 3:**
  - All hot query paths (`water_meters(household_id, is_active)`, `meter_readings(water_meter_id, recorded_at DESC)`, `meter_readings(household_id, recorded_at DESC)`, `consumption_goals(household_id, effective_from DESC)`, `audit_logs(household_id, created_at DESC)`) have dedicated composite B-tree indexes.
  - Every query uses narrow explicit `select` column projections and bounded pagination (`pageSize <= 100`) — zero `SELECT *` over-fetching.
  - Full `apps/api` suite (35 tests across 10 files including real PostgreSQL RLS & ES256 JWKS) completes in **`9.13s`**.
- **Not measured yet:** API p95 latency under load (`k6`/load benchmark in Phase 7).

---

## I. Cross-Platform Parity Status

- All Phase 3 backend endpoints and OpenAPI 3.1 schemas are ready as the single source of truth for both `apps/web` (Phase 4) and `apps/mobile` (Phase 5). Feature parity rows in [`docs/platform-parity.md`](../platform-parity.md) stay honestly marked `NOT STARTED` until client UI integration in Phases 4 & 5.

---

## J. Acceptance Criteria Table

| # | Phase 3 Acceptance Criterion | Status | Evidence |
|---|---|---|---|
| **AC-3.1** | PostgreSQL schema & immutable Prisma 7.10.1 migrations deployed (`zenqua_migrator` via `DIRECT_URL`) | **PASS** | 3 migrations deployed cleanly to `zenqua_local` & `zenqua_test` |
| **AC-3.2** | Supabase Auth JWT/JWKS verification implemented without guessing token format (`iss`, `aud`, `exp`, UUID `sub`) | **PASS** | `JwtVerifierService` (`jose@6.3.1`) verified against real ES256 JWKS server (`jwt-verifier.service.test.ts` & Group D) |
| **AC-3.3** | Core domain endpoints implemented (`households`, `membership`, `invitations`, `meters`, `readings`, `goals`, `me`, `audit-logs`) | **PASS** | All endpoints verified end-to-end in Group D (`35/35` API tests PASS) |
| **AC-3.4** | Fail-closed RLS & object/role authorization verified across Groups A, B, C, and D | **PASS (Local/Docker Full; Staging Live Probe Pending `DEC-011`)** | Group A (6/6), Group B (7/7), Group C (3/3), Group D (11 BOLA + 8 BFLA probes ALL `403`) |
| **AC-3.5** | Validation, pagination, safe error format, rate limiting, and audit events verified | **PASS** | Zod `422` validation, `pagination` metadata, `SafeHttpExceptionFilter`, `@fastify/rate-limit`, append-only `audit_logs` |
| **AC-3.6** | OpenAPI 3.1 published & Postman collection provided | **PASS** | `packages/api-contract/openapi.yaml`, `GET /api/v1/openapi.json`, `docs/API.md`, `docs/api/zenqua-v1.postman_collection.json` |
| **AC-3.7** | Local/demo seed isolated from production | **PASS** | Refused `APP_ENV=production` (`EXIT=1`); succeeded idempotently 2x on `local` (`EXIT=0`) |

---

## K. Known Issues, Limitations, Risks & Missing External Dependencies

1. **Supabase Staging Project (`DEC-011`, `DEC-018`):** Live Supabase Auth JWKS and Staging Data API HTTP disablement probe await a provisioned Supabase Staging project URL/credentials in `.env` (verified locally via real ES256 JWKS HTTP server and PostgreSQL Group C catalog/privilege tests).
2. **GitHub Remote (`DEC-011`):** Updated `.github/workflows/ci.yml` (now deploying Prisma migrations & running Groups A–D against CI Postgres 16) awaits remote repository linkage.
3. **Analytics / Forecast / Anomaly / Groq AI Endpoints:** Intentionally scheduled for **Phase 6** on top of the Phase 3 schema.

---

## L. Local Demo & Verification Instructions

```powershell
# 1. Ensure Docker PostgreSQL (port 5433) is running
pnpm db:up

# 2. Run idempotent local demo seed (refuses APP_ENV=production)
$env:APP_ENV='local'; pnpm --filter @zenqua/api prisma:seed

# 3. Execute all 44 Node tests including RLS Groups A-D & BOLA/IDOR
pnpm test

# 4. Run API locally and inspect live OpenAPI 3.1 JSON
pnpm dev:api
# Invoke-RestMethod http://localhost:4000/api/v1/openapi.json
```

---

## M. Recommendation & Required User Decisions Before Phase 4

- **Recommendation:** **Approve Phase 3 (`APPROVE PHASE 3`)** — the Prisma 7.10.1 database schema, 3 immutable migrations, fail-closed `FORCE`-RLS isolation (Groups A–D), ES256 JWKS auth, core `/api/v1` CRUD endpoints, OpenAPI 3.1 contract, Postman collection, guarded local seed, and security documentation are complete and 100% verified.
- **Decisions Needed Before Locking Phase 4 Web UI (currently `PROPOSED` in [`docs/DECISIONS.md`](../DECISIONS.md)):**
  1. **`DEC-022`** — Dark Mode Scope (`Option A` recommended: Light-only MVP with semantic token readiness vs. `Option B` build both themes in MVP).
  2. **`DEC-023`** — Compact `"Efisiensi & AI"` Measurable Metrics Panel (`Option A` Screen 18 Help/Privacy vs. `Option B` Screen 16 Household Settings vs. `Option C` omit from UI).

---

## N. Gate Pause

Phase 3 is **`APPROVED (Revision 1 — 2026-12-09)`** and execution is **STOPPED** per [`AGENTS.md`](../../AGENTS.md) Section 5. No Phase 6A, Phase 4, Phase 5, or Phase 6B work has started.

---

## O. Addendum — Phase 3 Revision 1 (2026-12-09: Decisions, Docs Housekeeping & Staging Readiness)

Executed strictly within docs, scripts, and configuration boundaries (zero domain application code modified):
1. **Decisions Recorded (`docs/DECISIONS.md`, `docs/PRD.md`, `docs/PHASE_STATUS.md`):**
   - `DEC-022`: **APPROVED Option A** (light-only MVP, semantic tokens ready for post-MVP dark mode).
   - `DEC-023`: **APPROVED Option A** (`"Efisiensi & AI"` measurable technical metrics panel on Screen 18).
   - `DEC-024`: **AMENDED** (official shader budget **`<= 8 KB` gzipped**, measured `7.62 KB`; official toggle **`"Hemat Baterai"`** unified across all documents).
   - `DEC-025`: **APPROVED Option A** (Phase 6 split into **Phase 6A** deterministic Water Intelligence & Reports before Phase 4 without Groq, and **Phase 6B** Groq AI after Phase 5).
   - `DEC-021`: remains `PROPOSED` with explicit hard constraint capping seed scripts to `APP_ENV=local|staging`.
2. **Documentation & Contract Housekeeping:**
   - Refreshed [`PRODUCT.md`](../../PRODUCT.md), [`DESIGN.md`](../../DESIGN.md), [`.impeccable/design.json`](../../.impeccable/design.json), [`docs/design/tokens.json`](../design/tokens.json), [`packages/design-tokens/tokens.json`](../../packages/design-tokens/tokens.json), [`docs/design/UX_ARCHITECTURE.md`](../design/UX_ARCHITECTURE.md), [`docs/design/UX_COPY_GUIDELINES.md`](../design/UX_COPY_GUIDELINES.md) (single authoritative glossary + Web/Flutter shared copy-catalog design proposal for Phase 4/5), [`docs/design/REFERENCES.md`](../design/REFERENCES.md), and [`docs/platform-parity.md`](../platform-parity.md) — purged stale `#1B6870`, `alpha 0.68-0.72`, `~3–6 KB`, `Mode Hemat Daya`, and legacy copy variants.
   - Authored [`ADR-005`](../ADR/ADR-005-jwks-auth-tenant-rls-and-security-definer.md), updated [`docs/ARCHITECTURE.md`](../ARCHITECTURE.md) & [`docs/TESTING.md`](../TESTING.md) to Phase 3 baseline, and appended decision-approval addendum to [`docs/reports/PHASE_2_REPORT.md`](PHASE_2_REPORT.md).
   - Completed [`docs/api/zenqua-v1.postman_collection.json`](../api/zenqua-v1.postman_collection.json) to **`28/28`** endpoints matching [`docs/API.md`](../API.md) and [`packages/api-contract/openapi.yaml`](../../packages/api-contract/openapi.yaml).
3. **Staging Readiness (Zero Credentials Committed; Unexecuted Until User Populates `.env`):**
   - Created [`infra/supabase/bootstrap-roles.sql`](../../infra/supabase/bootstrap-roles.sql), [`infra/supabase/STAGING_RUNBOOK.md`](../../infra/supabase/STAGING_RUNBOOK.md) (including 7 explicit Supabase Staging risks `S-01`–`S-07` without guessing dashboard menus), and [`scripts/verify-staging.mjs`](../../scripts/verify-staging.mjs) (syntax & `--help` verified; live execution intentionally withheld until user fills Staging `.env`).
4. **Next Gate:** Execution is paused awaiting explicit **`RUN PHASE 6A`**.
