# ZenQua — Engineering Architecture & Foundation Guide

> **Working Name Notice:** `ZenQua` (product) and `Tirta AI` (assistant sub-name, `DEC-017`) are temporary working names for the *Smart Water Conservation* UAS project (*Green Computing and Sustainable AI*).

**Phase:** Phase 6A Baseline (2026-12-09 — Deterministic Water Intelligence & Reports, Zero Groq)  
**Companion Docs:** [`docs/PRD.md`](PRD.md) · [`docs/DECISIONS.md`](DECISIONS.md) · [`docs/API.md`](API.md) · [`docs/SECURITY.md`](SECURITY.md) · [`DESIGN.md`](../DESIGN.md) · [`docs/platform-parity.md`](platform-parity.md) · [`docs/TESTING.md`](TESTING.md) · [`infra/deployment/README.md`](../infra/deployment/README.md) · [`infra/supabase/STAGING_RUNBOOK.md`](../infra/supabase/STAGING_RUNBOOK.md)

---

## 1. System Topology & Trust Boundaries

Both clients (Next.js Web and Flutter Mobile) consume **one NestJS modular monolith API (`/api/v1`)** backed by **one primary PostgreSQL database per environment** (`DEC-002`, `DEC-015`, `DEC-018`). Clients NEVER connect directly to PostgreSQL or Supabase Data API (`DEC-013`).

```mermaid
flowchart LR
  Web["Web Client\n(apps/web — Next.js 16.5 App Router\nPhase 4)"] -->|"HTTPS JSON + Bearer JWT\n+ x-request-id (/api/v1)"| API["NestJS 12 Modular Monolith\n(apps/api — Fastify 5\nAuthGuard + TenantDbService)"]
  Mobile["Mobile Client\n(apps/mobile — Flutter 3.47.2\nRiverpod + go_router + Dio, Phase 5)"] -->|"HTTPS JSON + Bearer JWT\n+ x-request-id (/api/v1)"| API
  Web -->|"Auth Only (/auth/v1/*)"| Auth["Supabase Auth\n(Asymmetric JWT / JWKS)"]
  Mobile -->|"Auth Only (/auth/v1/*)"| Auth
  API -->|"jose createRemoteJWKSet\n(iss, aud, exp, UUID sub)"| Auth
  API -->|"DATABASE_URL\nPrismaPg + pg.Pool\nzenqua_app_runtime (NOBYPASSRLS)\n8-Step FORCE-RLS tx"| DB["PostgreSQL 16 (13 Tables)\nENABLE + FORCE RLS\n(Local Docker / Separate Supabase\nStaging & Production — DEC-018)"]
  CLI["Explicit CI/Ops Migration\n(prisma migrate deploy)"] -->|"DIRECT_URL\nzenqua_migrator (Owner)"| DB
  API -->|"Server-Only PII-Stripped Context\nPhase 6B (DEC-025)"| Groq["Groq Chat Completions API\n(Timeout + Budget + Fallback)"]
```

> **Phase 6 Split (`DEC-025` Approved Option A):** Deterministic Water Intelligence & Reports (**Phase 6A**: usage interval engine, daily analytics, forecasts, per-meter anomalies + calibration, rule-based recommendations, alerts, summary report & CSV export) execute **immediately after Phase 3 and before Phase 4/5** with zero Groq dependency. Server-side Groq AI (**Phase 6B**: Tirta AI chat, quotas, fallback, `ai_usage_logs`, and Screen 18 `Efisiensi & AI` quota status per `DEC-023`) executes **after Phase 5**.

---

## 2. Monorepo Package & Dependency Graph (`ADR-001`)

```mermaid
flowchart TD
  Config["@zenqua/config\n(TS strict + ESLint base)"]
  Tokens["@zenqua/design-tokens\n(Canonical WCAG 2.2 AA tokens)"]
  Contract["@zenqua/api-contract\n(OpenAPI 3.1 + TS guards)"]
  API["@zenqua/api\n(NestJS 12 + Fastify 5 + Prisma 7.10.1\n13 Entities + FORCE-RLS + /api/v1 CRUD)"]
  Web["@zenqua/web\n(Next.js 16.5 + React 19)"]
  Mobile["zenqua_mobile (Flutter/Dart)\nIndependent pubspec.lock"]

  Tokens --> Config
  Contract --> Config
  API --> Config
  API --> Contract
  Web --> Config
  Web --> Tokens
  Web --> Contract
  Mobile -. "Synced token values & /api/v1 contract" .-> Tokens
  Mobile -. "Consumes /api/v1 OpenAPI" .-> Contract
```

- **Node/TS Workspace (`pnpm@9.15.4`):** `apps/api`, `apps/web`, `packages/config`, `packages/design-tokens`, `packages/api-contract`.
- **Flutter/Dart Workspace (Native Tooling — `DEC-006`):** `apps/mobile` (`flutter pub`, `flutter analyze`, `flutter test`).

---

## 3. Backend Architecture (`apps/api`, `ADR-002` & `ADR-005`)

### 3.1 HTTP Edge, Correlation ID, Rate Limiting & Observability
1. Incoming requests enter Fastify 5 (`@nestjs/platform-fastify@12.6.3`) under global prefix `/api/v1`.
2. `sanitizeRequestId()` validates an optional incoming `x-request-id` (`^[A-Za-z0-9._-]{1,64}$`) to block CRLF log/header injection, generating a UUIDv4 otherwise; Fastify echoes `x-request-id` on every response.
3. `@fastify/helmet@13.2.1` enforces security headers (`nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, CSP); `@fastify/cors@11.4.3` enforces an explicit origin allowlist from `WEB_ORIGIN` (rejecting `*` in `staging`/`production`); `@fastify/rate-limit@11.3.0` protects endpoints against request floods.
4. Pino `10.4.0` writes structured JSON events (`http_request_completed`, `auth_jwt_rejected`, `rls_bootstrap_denied`, `meter_reading_reset_confirmed`, `audit_event_recorded`) with strict redaction of `authorization`, `cookie`, `password`, `token`, `apiKey`, `secret`, `DATABASE_URL`, and `DIRECT_URL`.
5. `SafeHttpExceptionFilter` normalizes every error into `@zenqua/api-contract`'s `ErrorResponse` (`code`, `message`, `requestId`, `timestamp`, optional `details`) and redacts all `5xx` internals to `"Internal server error"`.

### 3.2 Authentication & Fail-Closed 8-Step RLS Isolation (`ADR-005`)
- **JWT Verification (`AuthModule`):** `JwtVerifierService` (`jose@6.3.1` `createRemoteJWKSet`) verifies Supabase Auth asymmetric JWT signatures, `iss`, `aud`, `exp`, and RFC4122 UUID `sub`, failing closed (`401`) on any invalid/missing token.
- **Prisma `7.10.1` & Dual DB Roles (`DEC-013`, `DEC-015`):**
  - `apps/api/prisma.config.ts` binds explicit CLI migrations (`prisma migrate deploy`) solely to `DIRECT_URL` (`zenqua_migrator`, port `5432` direct IPv6 or Supavisor session pooler IPv4; **never** transaction pooler `6543`). Zero legacy `url`/`directUrl` in `schema.prisma`.
  - `DatabaseService` connects runtime `PrismaClient` via `@prisma/adapter-pg` (`PrismaPg`) + `pg.Pool` as non-owner `NOBYPASSRLS` role `zenqua_app_runtime` (`DATABASE_URL`).
- **Transaction-Scoped RLS Executor (`TenantDbService`):**
  - `withUserContext` (caller-scoped routes) and `withHouseholdContext` (8-step fail-closed bootstrap: `app.current_user_id` -> `household_members` bootstrap query -> role check -> verified `app.current_household_id` -> all tenant queries & `audit_logs` in the same interactive `$transaction`). Global `PrismaClient` queries are forbidden for domain data.
- **Immutable Migrations Deployed (Phase 3):**
  - `202612080001_init_domain_schema`: All **13 domain tables**, `DECIMAL(14,3)` volumes, constraints, and composite B-tree indexes.
  - `202612080002_rls_policies_and_security_definer`: Revoked `PUBLIC`/`anon`/`authenticated` grants, least-privilege `zenqua_app_runtime` DML (`audit_logs` append-only), `ENABLE` + `FORCE ROW LEVEL SECURITY` on all 13 tables, bootstrap/tenant policies, and audited `SECURITY DEFINER` functions (`create_household_with_owner`, `accept_household_invitation`, anti-recursion predicates).
  - `202612080003_security_definer_owner_rls_policies`: Scoped `TO zenqua_migrator` `FORCE`-RLS policies strictly bound to `app_current_user_id()` (`ADR-005`), keeping `FORCE RLS` on `13/13` tables and zero `BYPASSRLS`.

### 3.3 Phase 3 & Phase 6A Modular Monolith Domain Modules
| Module | Directory | Responsibility & Key Invariants |
|---|---|---|
| `HealthModule` | `apps/api/src/modules/health/` | Public `/health` liveness and `/health/ready` (`SELECT 1`) readiness probes |
| `OpenApiModule` | `apps/api/src/modules/openapi/` | Serves parsed `packages/api-contract/openapi.yaml` (`38` endpoints) at `GET /api/v1/openapi.json` |
| `AuthModule` | `apps/api/src/modules/auth/` | `JwtVerifierService`, `AuthGuard`, `@CurrentUser()` |
| `UsersModule` | `apps/api/src/modules/users/` | `GET/PATCH /me` (own profile + active households) |
| `HouseholdsModule` | `apps/api/src/modules/households/` | Households (`create_household_with_owner`), members (sole-owner `409` guard + safe co-member `displayName`), invitations (SHA-256 `token_hash`, `[DEMO MODE — Email Not Sent]` per `DEC-012`, non-enumerating `/invitations/accept`) |
| `MetersModule` | `apps/api/src/modules/meters/` | Water meter CRUD + status toggle; locks `sourceUnit` (`409 METER_UNIT_LOCKED`) once readings exist; `contributesToHouseholdTotal` (`DEC-016`) |
| `ReadingsModule` | `apps/api/src/modules/readings/` | BigInt decimal-safe `1 m³ = 1,000 L` conversion (`DEC-009`), duplicate/future/unit validation, explicit `422 RESET_CONFIRMATION_REQUIRED` & `METER_REPLACED`, same-tx per-meter anomaly evaluation, audited corrections/deletes, pagination |
| `GoalsModule` | `apps/api/src/modules/goals/` | Effective-dated household daily targets (`target_liters_per_day`, household IANA timezone, immutable history per `DEC-014`) + active recommendation cache invalidation |
| `AuditModule` | `apps/api/src/modules/audit/` | Same-transaction append-only audit logger + `OWNER`-only paginated `GET /audit-logs` |
| `IntelligenceModule` *(Phase 6A)* | `apps/api/src/modules/intelligence/` | Pure deterministic engines (`timezone.util`, `consumption.engine`, `forecast.engine`, `anomaly.engine`, `recommendations.engine`, `csv.util`), `WaterIntelligenceService` (tx-scoped, zero N+1, 6h recommendation cache), and `EndpointRateLimitService` |
| `AnalyticsModule` *(Phase 6A)* | `apps/api/src/modules/analytics/` | `GET /dashboard` & `GET /analytics` (contributing meters only per `DEC-016`, `Catatan Langsung` vs. `Perkiraan Harian`, independent `forecast_sufficiency_status` & per-meter `anomaly_baseline_status`) |
| `AlertsModule` *(Phase 6A)* | `apps/api/src/modules/alerts/` | `GET /anomalies/baselines`, `GET /alerts`, `PATCH /alerts/:aid` (non-diagnostic wording, immutable `evidenceSnapshot`, audited acknowledgement/dismissal) |
| `RecommendationsModule` *(Phase 6A)* | `apps/api/src/modules/recommendations/` | `GET /recommendations`, `POST /recommendations/refresh`, `PATCH .../:recId/feedback` (deterministic `RULES_ONLY` candidates, zero Groq, explicit TTL cache) |
| `ReportsModule` *(Phase 6A)* | `apps/api/src/modules/reports/` | `GET /reports/summary` (`Laporan Pemakaian Air`) & security-gated `GET /reports/export.csv` (`DEC-012`: RBAC, `429 Retry-After` rate limit, 365-day / 5,000-row bounds, formula-injection neutralization, audit log) |

*(Planned Phase 6B modules per `DEC-025`: `AiModule` / server-side Groq gateway + `ChatModule` + Screen 18 `Efisiensi & AI` quota status endpoint.)*

---

## 4. Environment & Infrastructure Matrix (`ADR-004`)

- See [`infra/deployment/README.md`](../infra/deployment/README.md) for the complete `local` / `test` / `staging` / `production` matrix and `.env.example` for all non-secret defaults.
- Local Docker Compose (`infra/docker/docker-compose.yml`) binds PostgreSQL 16 to dedicated host port **`5433`** (`${LOCAL_PG_PORT:-5433}:5432`) and initializes `zenqua_local`, `zenqua_test`, `zenqua_migrator`, `zenqua_app_runtime` (`NOBYPASSRLS`), `anon`, and `authenticated` via [`infra/docker/postgres/init/01-init-roles.sql`](../infra/docker/postgres/init/01-init-roles.sql).
- Supabase Staging provisioning bootstrap SQL and verification script live in [`infra/supabase/bootstrap-roles.sql`](../infra/supabase/bootstrap-roles.sql), [`infra/supabase/STAGING_RUNBOOK.md`](../infra/supabase/STAGING_RUNBOOK.md), and [`scripts/verify-staging.mjs`](../scripts/verify-staging.mjs).

---

## 5. Supply-Chain & Security Controls

- **`.gitignore` + `scripts/check-secrets.mjs`:** Blocks `.env`, `.env.*` (except `.env.example`), and keys; scans workspace files in CI (`274` files scanned, `0` findings in Phase 3).
- **`.npmrc` (`ignore-scripts=true`):** Blocks unreviewed third-party lifecycle scripts during `pnpm install`.
- **CI Gates (`.github/workflows/ci.yml`):** Automated parallel checks for secret hygiene, Prettier formatting, ESLint, TypeScript strict checking, Prisma `validate` + `migrate deploy` + `generate` against real PostgreSQL 16 with role separation, all 44 Node tests (including RLS Groups A–D & BOLA/BFLA), `pnpm audit --audit-level=high`, Flutter Android debug build, and Flutter macOS iOS `--no-codesign` compilation (`DEC-010`).

---

## 6. Formal ADR Index

- [`ADR-001`](ADR/ADR-001-monorepo-and-dual-toolchain.md) — Monorepo Layout & Dual-Toolchain Split (`pnpm` + Flutter/Dart)
- [`ADR-002`](ADR/ADR-002-backend-nestjs12-fastify-prisma7.md) — Backend Stack Lock (NestJS 12 ESM, Fastify 5, Prisma 7.10.1 GA, TypeScript 5.9.3)
- [`ADR-003`](ADR/ADR-003-web-nextjs16-and-flutter-mobile-foundation.md) — Web (Next.js 16.5 App Router) & Mobile (Flutter 3.47.2) Client Foundation
- [`ADR-004`](ADR/ADR-004-environment-isolation-and-local-docker-postgres.md) — Four-Environment Isolation & Local Docker PostgreSQL Role Separation
- [`ADR-005`](ADR/ADR-005-jwks-auth-tenant-rls-and-security-definer.md) — Supabase JWKS Verification, `TenantDbService` Fail-Closed Bootstrap & Migration 0003 `SECURITY DEFINER` / `FORCE RLS` Policies
