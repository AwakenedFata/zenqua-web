# ADR-004: Four-Environment Isolation & Local Docker PostgreSQL Role Separation

- **Status:** Accepted (implements `DEC-013`, `DEC-015`, `DEC-018`, `DEC-020`)
- **Date:** 2026-12-08
- **Phase:** Phase 2 — Engineering Foundation & Monorepo

## Context
ZenQua requires strict separation across `local`, `test`, `staging`, and `production` environments (`DEC-018`) and least-privilege PostgreSQL role separation (`DEC-013`: owner migration role via `DIRECT_URL` vs. non-owner `NOBYPASSRLS` runtime role via `DATABASE_URL`). During local Phase 2 setup on Windows 11, a pre-existing host Windows `postgres.exe` process occupied TCP port `5432`, shadowing Docker Desktop's default port mapping.

## Decision
1. **Isolated Local Docker PostgreSQL (`infra/docker/docker-compose.yml`):**
   - Runs `postgres:16-alpine` bound to dedicated host port **`5433`** (`${LOCAL_PG_PORT:-5433}:5432`) so ZenQua never collides with pre-existing host PostgreSQL installations on `5432`.
   - Optional `mailpit` service (`--profile mail`, ports `1025` / `8025`) captures local transactional emails (`DEC-020`).
2. **Parity Role Initialization (`infra/docker/postgres/init/01-init-roles.sql`):**
   - Provisions `zenqua_local` and isolated `zenqua_test` databases, both owned by `zenqua_migrator` (`DIRECT_URL`).
   - Provisions least-privilege `zenqua_app_runtime` (`NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS`) for `DATABASE_URL`.
   - Creates non-login `anon` and `authenticated` mirror roles with revoked `public` privileges and `ALTER DEFAULT PRIVILEGES` revocations so Phase 3's RLS & Group C privilege test suites run identically in local Docker, GitHub Actions CI, and Supabase.
3. **Environment Variable Validation:**
   - `.env.example` documents all non-secret defaults and placeholders across `local`, `test`, `staging`, and `production`.
   - Real `.env` and `.env.*` files are blocked in `.gitignore` and verified by `scripts/check-secrets.mjs` in CI.

## Alternatives Considered
- **Binding Docker PostgreSQL to host port `5432`:** Rejected after live diagnosis proved host Windows PostgreSQL shadows `localhost:5432`, breaking clean-clone reproducibility.
- **Using superuser `postgres` in local development:** Rejected because superuser bypasses PostgreSQL RLS, hiding broken `DEC-013` policies until staging.

## Consequences
- Live integration test (`apps/api/src/database/database.service.test.ts`) already proves `zenqua_app_runtime` runs with `rolsuper = false` and `rolbypassrls = false` against `zenqua_test`.
- Both local development and CI execute the exact same `01-init-roles.sql` initialization script.
