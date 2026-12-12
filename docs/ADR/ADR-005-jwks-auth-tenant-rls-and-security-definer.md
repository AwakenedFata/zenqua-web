# ADR-005: Supabase JWKS Verification, `TenantDbService` Fail-Closed RLS Bootstrap & Migration 0003 `SECURITY DEFINER` / `FORCE RLS` Policies

- **Status:** Accepted (implements `DEC-003`, `DEC-013`, `DEC-019`)
- **Date:** 2026-12-09 *(implemented in Phase 3 on 2026-12-08; formally codified in Phase 3 Revision 1)*
- **Phase:** Phase 3 — Backend, Database, Authentication & API Contract

## Context

ZenQua's single NestJS API (`apps/api`) serves both Next.js Web and Flutter Mobile over one PostgreSQL primary database per environment (`DEC-002`, `DEC-018`). Three interacting security requirements had to be solved together without weakening defense-in-depth:

1. **Asymmetric Supabase Auth JWT Verification (`DEC-003`):** Clients authenticate exclusively through Supabase Auth and present a `Bearer` JWT to NestJS. The backend must verify tokens cryptographically without guessing claims, without sharing legacy symmetric secrets, and must fail closed (`401`) on invalid/expired/wrong-issuer/wrong-audience/non-UUID tokens.
2. **Fail-Closed Transaction-Scoped Tenant Isolation (`DEC-013`):** Every tenant query must execute under the non-owner `NOBYPASSRLS` runtime role (`zenqua_app_runtime`) with `ENABLE ROW LEVEL SECURITY` and `FORCE ROW LEVEL SECURITY` active on all **13 application tables**, avoiding circular RLS bootstrap deadlocks and connection-pool context bleed across concurrent requests.
3. **Non-Bootstrap Paths Under `FORCE ROW LEVEL SECURITY` (`DEC-019`):** Creating a user's first household (`create_household_with_owner`) and accepting an invitation as a non-member (`accept_household_invitation`) cannot depend on a pre-existing `app.current_household_id`. During live PostgreSQL execution in Phase 3, `FORCE ROW LEVEL SECURITY` surfaced a critical PostgreSQL invariant: because **both** `zenqua_app_runtime` and table owner `zenqua_migrator` have `NOBYPASSRLS`, PostgreSQL enforces RLS **even inside `SECURITY DEFINER` functions owned by `zenqua_migrator`**, rejecting inserts with SQLSTATE `42501` unless explicit policies exist for `zenqua_migrator`.

## Decision

1. **Supabase JWKS Verification (`apps/api/src/modules/auth/jwt-verifier.service.ts`):**
   - Use **`jose@6.3.1`** (`createRemoteJWKSet` + `jwtVerify`) pointing to environment-configured `SUPABASE_JWKS_URL`.
   - Validate asymmetric signature, exact `issuer` (`SUPABASE_JWT_ISSUER`), `audience` (`SUPABASE_JWT_AUDIENCE`), token expiry (`exp`), and strict RFC4122 UUID format on `sub`.
   - Enforce fail-closed `401 UNAUTHORIZED` via `AuthGuard` on every private route; emit structured Pino `auth_jwt_rejected` events without logging raw tokens.

2. **Mandatory 8-Step Fail-Closed Transaction-Scoped Executor (`apps/api/src/database/tenant-db.service.ts`):**
   - Global `PrismaClient` queries are forbidden for tenant data. Every protected handler executes through either:
     - `withUserContext(userId, fn)` — for strictly user-scoped operations (`/me`, listing caller's households, atomic household creation, invitation acceptance), executing inside a Prisma interactive `$transaction` after parameterized `SELECT set_config('app.current_user_id', $1, true)`.
     - `withHouseholdContext({ userId, householdId, requiredRole, requestId }, fn)` — executing the exact 8-step `DEC-013` sequence inside one Prisma interactive transaction:
       1. Verify JWT in `AuthGuard` (`401` on failure).
       2. Open `prisma.$transaction`.
       3. Execute parameterized `SELECT set_config('app.current_user_id', $1, true)`.
       4. Query `household_members` through the **same `tx`** under the user-scoped bootstrap `SELECT` policy (`household_members_bootstrap_select_own`: `user_id = public.app_current_user_id()`).
       5. Verify active membership and required role (`OWNER` / `MEMBER`); fail closed (log `rls_bootstrap_denied`, roll back `tx` without setting `app.current_household_id`, throw `403 FORBIDDEN`) if missing or unauthorized.
       6. Execute parameterized `SELECT set_config('app.current_household_id', $1, true)` strictly from the database-verified membership record.
       7. Execute all domain queries and same-transaction `audit_logs` inserts through the **same `tx`**.
       8. Commit on success or roll back on error (PostgreSQL automatically discards transaction-local `set_config(..., true)` settings before returning the connection to `pg.Pool`).

3. **Audited `SECURITY DEFINER` Functions (`Migration 0002` — `202612080002_rls_policies_and_security_definer`):**
   - Implement `public.create_household_with_owner`, `public.accept_household_invitation` (matching SHA-256 `token_hash` with row lock `FOR UPDATE` and atomic `audit_logs` insert), and anti-recursion RLS predicates (`app_user_has_active_membership`, `app_is_active_household_owner`, `app_is_active_co_member`).
   - Hardening invariants on every function: `SET search_path = pg_catalog, public`, `REVOKE ALL` from `PUBLIC`/`anon`/`authenticated`, and `GRANT EXECUTE` strictly to `zenqua_app_runtime`.

4. **Scoped `FORCE`-RLS Policies for `zenqua_migrator` (`Migration 0003` — `202612080003_security_definer_owner_rls_policies`):**
   - Preserve `ENABLE` + `FORCE ROW LEVEL SECURITY` on all 13 tables AND keep `NOBYPASSRLS` on **both** `zenqua_app_runtime` and `zenqua_migrator`.
   - Define narrow `TO zenqua_migrator` RLS policies strictly gated by `public.app_current_user_id() IS NOT NULL` and caller-row ownership checks (`households.created_by_user_id = app_current_user_id()`, `household_members.user_id = app_current_user_id()`, `household_invitations` `PENDING -> ACCEPTED` with `accepted_by_user_id = app_current_user_id()`, and `audit_logs.actor_user_id = app_current_user_id()`).
   - No `zenqua_migrator` policy exists for `water_meters`, `meter_readings`, `consumption_goals`, `alerts`, `recommendations`, `chat_sessions`, `chat_messages`, or `ai_usage_logs` — ensuring tenant data tables stay strictly governed by `zenqua_app_runtime` + verified `app.current_household_id`.

## Alternatives Considered

- **Granting `BYPASSRLS` to `zenqua_migrator`:** Rejected. While it would make `SECURITY DEFINER` writes succeed immediately, any logic bug in a `SECURITY DEFINER` function would silently bypass RLS across all tenants and violate the zero-`BYPASSRLS` commitment (`DEC-013`, `DEC-019`).
- **Disabling `FORCE ROW LEVEL SECURITY` on bootstrap tables (`households`, `household_members`, `household_invitations`, `audit_logs`):** Rejected. Breaks the `13/13` `ENABLE + FORCE RLS` invariant enforced by Group C2 automated catalog audits and weakens defense-in-depth if a table-owner connection is ever misused.
- **Using Supabase `service_role` in NestJS runtime for household creation or invite acceptance:** Rejected. Explicitly forbidden by `DEC-013` and `DEC-019` because `service_role` bypasses RLS completely.
- **Verifying JWTs via legacy shared HS256 secret:** Rejected in favor of asymmetric JWKS (`createRemoteJWKSet`), avoiding long-lived shared signing secrets in the API and supporting seamless key rotation.

## Consequences

- **Proven Defense-in-Depth:** Automated tests against real Docker PostgreSQL 16 (`zenqua_test`) and a live ES256 JWKS server verify every layer:
  - `jwt-verifier.service.test.ts` (`2/2`): valid ES256 JWT accepted; expired/wrong-issuer/wrong-audience/wrong-key/non-UUID `sub` rejected.
  - Group A (`6/6`): missing context returns 0 rows & rejects writes; Household A vs. B unfiltered isolation; rollback safety; `Pool(max: 1)` reuse with zero context bleed; 12 concurrent mixed-tenant requests.
  - Group B (`7/7`): user-scoped bootstrap + all 4 `DEC-019` non-bootstrap paths (`create_household_with_owner`, non-enumerating invitation acceptance, co-member profile projection, `MEMBER` RLS write denial).
  - Group C (`3/3`): `zenqua_app_runtime` proven `rolsuper=false`, `rolbypassrls=false`, non-owner of all 13 tables, zero `CREATE` on `public`, append-only `audit_logs`, `13/13` `ENABLE + FORCE RLS`, `anon`/`authenticated` zero table & function privileges.
  - Group D (`4/4`): full CRUD flow + `11` cross-household BOLA probes (`403`) + `8` `MEMBER` BFLA probes (`403`).
- **Operational Constraint for Phase 6A/6B & Staging:**
  - All future analytics, alert, recommendation, and AI queries (Phases 6A & 6B) MUST run as `zenqua_app_runtime` inside `TenantDbService.withHouseholdContext` (never global `PrismaClient` and never new `SECURITY DEFINER` functions unless explicitly audited via ADR).
  - Live Supabase Staging verification of JWKS format, `zenqua_migrator` ownership, and disabled Data API HTTP rejection executes via [`infra/supabase/STAGING_RUNBOOK.md`](../../infra/supabase/STAGING_RUNBOOK.md) and [`scripts/verify-staging.mjs`](../../scripts/verify-staging.mjs) once Staging credentials are populated (`DEC-011`).
