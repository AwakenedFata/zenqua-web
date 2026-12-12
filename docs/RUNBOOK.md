# ZenQua — Operational Runbook, Observability & Rollback Guide

**Baseline:** Phase 9 Operational Readiness & Live Cloud Staging (`0.8.0-rc1`, 2026-12-12)  
**Live Cloud Staging Endpoints (Verified):**
- **Web (Vercel):** https://zenqua-app.vercel.app
- **API (Railway Southeast Asia):** https://zenqua-web-production.up.railway.app
- **Supabase Staging (`ap-southeast-1`):** `lsoyzvlntetppmhchhyn` (`PG 17.12`, Supavisor Session Pooler `5432`)
- **Separate Production Infrastructure (`DEC-018`, `DEC-020`):** Pending user provisioning of separate Supabase Production project + verified Custom SMTP + dedicated Production Railway/Vercel projects (see Section 6 below).

**Companion Docs:** [`infra/supabase/STAGING_RUNBOOK.md`](../infra/supabase/STAGING_RUNBOOK.md) · [`infra/deployment/README.md`](../infra/deployment/README.md) · [`docs/SECURITY.md`](SECURITY.md) · [`docs/GREEN_COMPUTING.md`](GREEN_COMPUTING.md) · [`docs/TESTING.md`](TESTING.md) · [`docs/USER_GUIDE.md`](USER_GUIDE.md) · [`docs/UAS_DEMO_SCRIPT.md`](UAS_DEMO_SCRIPT.md)

---

## 1. Service Health & Verification Endpoints

| Endpoint | Auth | Purpose | Healthy Signal |
|---|---|---|---|
| `GET /api/v1/health` | Public | Process liveness probe (container `HEALTHCHECK` & load balancer) | `200 OK`, `{"status":"ok","service":"zenqua-api"}` |
| `GET /api/v1/health/ready` | Public | Live PostgreSQL connectivity probe via `zenqua_app_runtime` (`PrismaPg`) | `200 OK`, `{"status":"ok","checks":{"database":"up"}}` (`503` if DB unreachable) |
| `GET /api/v1/ai/quota-status?householdId=<id>` | Bearer JWT | Real-time Tirta AI operational mode, circuit-breaker state, household daily budget & 24h telemetry | `200 OK`, `activeMode: "GROQ_ACTIVE"` (or `"RULES_FALLBACK_ONLY"` when degraded) |
| `GET <SUPABASE_URL>/auth/v1/health` | `apikey` | Supabase Auth (GoTrue) liveness | `200 OK` (`GoTrue`) |
| `GET <SUPABASE_URL>/auth/v1/.well-known/jwks.json` | Public | Active asymmetric JWT signing keys (`ES256`/`RS256`) | `200 OK`, `keys.length >= 1` |

---

## 2. Structured Observability & On-Call Telemetry Queries

All backend logs emit single-line JSON via Pino (`apps/api/src/common/logging/logger.ts`) with strict redaction of `authorization`, `cookie`, `apiKey`, `groqApiKey`, `password`, `token`, `inviteToken`, and `DATABASE_URL`. Every HTTP request propagates a sanitized `x-request-id` correlation header (`^[A-Za-z0-9._-]{1,64}$`) and `entryPoint: "http_api"`.

### Key Structured Log Events (Verified Live on Staging)
- **`http_request_completed`**: `{ event, entryPoint, requestId, method, url (query-stripped), statusCode, durationMs }`
- **`groq_ai_call`**: `{ event, feature ("TIRTA_CHAT" | "RECOMMENDATION_PHRASING"), model, status ("SUCCESS" | "PROVIDER_RATE_LIMITED" | "TIMEOUT" | "INVALID_OUTPUT" | "PROVIDER_ERROR" | "DISABLED"), httpStatus, errorCode, latencyMs, promptTokens, completionTokens, fallbackUsed, requestId }`
- **`audit_event_recorded`**: `{ event, entryPoint, requestId, action, entityType, entityId }`

### On-Call Diagnostic Questions Mapped to Signals
1. **"Why did a user request fail?"** -> Filter logs by `requestId` returned in the safe client error payload (`error.requestId`) and trace `http_request_completed` -> `groq_ai_call` / `audit_event_recorded`.
2. **"Is Tirta AI healthy or falling back?"** -> Filter `event == "groq_ai_call"` and aggregate `status`, `httpStatus`, `errorCode`, `fallbackUsed`, `latencyMs`, `promptTokens`, `completionTokens`.
3. **"Is Supabase PostgreSQL pool saturated?"** -> Check `/api/v1/health/ready` (`503`) and query `pg_stat_activity` for active connections under `zenqua_app_runtime` against `DB_POOL_MAX` (`10`).

---

## 3. Symptom-Based Alerting & Error Budget Release Gate

| Symptom Metric | Severity | Threshold | Immediate First Check |
|---|---|---|---|
| API `5xx` Error Rate | **Page** | `> 1%` sustained for `5 min` | Check `/api/v1/health/ready` + filter Pino logs `statusCode >= 500` by `requestId` |
| Standard Read `p95` Latency | **Ticket** | `> 500 ms` sustained `10 min` | Check Supabase region health, Supavisor pool saturation, and `durationMs` by route |
| Dashboard Aggregate `p95` Latency | **Ticket** | `> 800 ms` sustained `10 min` | Verify recommendation cache hit rate (`6h` TTL) and DB slow queries |
| Groq Fallback Ratio (`fallbackUsed == true`) | **Ticket** | `> 25%` over `15 min` (when `AI_ENABLED=true`) | Filter `event == "groq_ai_call"` for `httpStatus == 429`, `errorCode == "json_validate_failed"`, or circuit-breaker open |
| Unexpected `/rest/v1/*` `2xx` Response | **Page (Security)** | Any single `2xx` from `scripts/verify-staging.mjs` | Immediately disable Supabase Data API (`DEC-013`) and re-audit `anon`/`authenticated` grants |

### Release Promotion Decision Gate
- **Advance (Green):** Error rate `< 1%`, `verify-staging.mjs --require-jwt` `7/7 PASS`, live E2E smoke test PASS, zero secret/audit findings.
- **Hold (Yellow):** Elevated latency (`20–50%` over baseline) or Groq fallback spikes -> investigate telemetry before promoting Staging to Production.
- **Roll Back (Red):** Error rate `> 2x` baseline, data integrity defect, RLS/BOLA failure, or `5xx` spike -> execute Section 5 rollback immediately.

---

## 4. Migration Promotion, Backup & Restore Procedure (`DEC-015`, `DEC-018`)

### Pre-Deploy Migration Gate (Explicit CLI Only — NEVER on Container Startup)
1. Confirm target `DIRECT_URL` uses **`zenqua_migrator`** on port **`5432`** (Direct IPv6 or Supavisor Session Pooler IPv4; **NEVER** Transaction Pooler port `6543`).
2. Take a fresh backup snapshot before applying schema changes:
   - **Supabase Managed Backup / PITR:** Trigger/confirm backup in Supabase Dashboard (**Database -> Backups**).
   - **Logical `pg_dump` Export (if needed before destructive DDL):**
     ```powershell
     pg_dump "$env:DIRECT_URL" --format=custom --no-owner --no-acl -f "zenqua-pre-release-$(Get-Date -Format yyyyMMdd-HHmm).dump"
     ```
3. Validate and deploy committed migrations:
   ```powershell
   pnpm --filter @zenqua/api prisma:validate
   pnpm --filter @zenqua/api prisma:migrate:deploy
   ```
4. Re-run `pnpm --filter @zenqua/api prisma:migrate:deploy` once to confirm idempotency (`No pending migrations to apply`).
5. Run `node scripts/verify-staging.mjs --require-jwt` (for Staging) and confirm `7 PASS, 0 FAIL`.
6. **Demo Seed Isolation (`DEC-021` Approved Option A):** `pnpm --filter @zenqua/api prisma:seed` is **STRICTLY allowed only in `local` and `staging`**; `APP_ENV=production` is hard-blocked (`exit 1`).

---

## 5. Rollback Plans & Incident Playbooks

### 5.1 Instant AI Kill Switch (`< 1 minute`)
- **Trigger:** Runaway Groq errors, upstream outage, or unintended model output behavior.
- **Action:** Set `AI_ENABLED=false` in API host environment variables and reload/restart the API service.
- **Expected Effect:** All core features (dashboard, readings, goals, alerts, analytics, CSV/PDF reports, deterministic rules-based recommendations) continue operating at 100% with zero Groq calls; Tirta AI surfaces show `Saran praktis (tanpa AI)` cleanly.

### 5.2 Web App Rollback (`< 2 minutes`)
- **Action (Vercel):** Open Vercel Project -> **Deployments** -> select previous verified release -> **Promote to Production** (or `npx vercel rollback <deployment-url>`).
- **Verify:** Open `/`, `/auth/sign-in`, `/dashboard` and verify `200 OK`, `Content-Security-Policy` header, and `0` console errors.

### 5.3 Backend API Container Rollback (`< 5 minutes`)
- **Action (Render / Railway / Fly.io):** Redeploy previous tagged container image / commit SHA (`git revert <bad-commit>` or host Rollback button).
- **Verify:** `GET /api/v1/health` (`200`), `GET /api/v1/health/ready` (`200`, `database: "up"`), `GET /api/v1/me` (`401` unauthenticated, `200` with valid JWT).

### 5.4 Database Rollback (`< 15 minutes`, Forward-Fix Preferred)
- ZenQua migrations follow expand/contract forward-only discipline. Never run `prisma migrate reset` on Staging or Production.
- If a migration fails mid-apply before committing DDL (like Phase 8 Risk S-03/S-10): resolve the rolled-back record via `pnpm --filter @zenqua/api exec prisma migrate resolve --rolled-back <migration_name>` after fixing root cause.
- If a committed migration introduces a data-corruption defect: put API in maintenance or roll back API image, restore the pre-release Supabase backup / `pg_dump` snapshot into a clean recovery target, and verify with `scripts/verify-staging.mjs`.

### 5.5 Incident Playbook — Quick Reference

| Incident | Likely Cause | First Diagnostic & Recovery |
|---|---|---|
| **Supabase Auth `503 Service Unavailable`** | Missing `CONNECT ON DATABASE postgres` for `supabase_auth_admin` (Risk S-08) or Supabase project paused (Risk S-07) | Verify `GET <SUPABASE_URL>/auth/v1/health`; check project Active state; if `CONNECT` was revoked, run `GRANT CONNECT ON DATABASE postgres TO PUBLIC;` in SQL Editor. |
| **All `/api/v1/*` return `401 Unauthorized`** | Legacy HS256 JWT enabled instead of asymmetric ES256/RS256 (Risk S-06) or mismatched `SUPABASE_JWT_ISSUER` | Open `<SUPABASE_URL>/auth/v1/.well-known/jwks.json`; confirm `keys.length >= 1` (`ES256`/`RS256`/`EdDSA`); confirm `SUPABASE_JWT_ISSUER` has no trailing slash. |
| **API DB connect fails (`self-signed certificate`)** | `node-postgres` treating `?sslmode=require` as `verify-full` against Supavisor CA (Risk S-09) | Append `?uselibpqcompat=true&sslmode=require` (or configure official Supabase Root CA + `sslmode=verify-full` for Production). |
| **Groq `400 json_validate_failed` or `429`** | Model omitted a required JSON key or free-tier RPD/TPM limit hit | Check `groq_ai_call` logs for `errorCode`/`httpStatus`; gateway performs 1 bounded correction retry on `json_validate_failed`, 0 retries on `429`, and falls back deterministically to `Saran praktis (tanpa AI)`. |

---

## 6. Separate Production Promotion Gate (`DEC-018`, `DEC-020`, `DEC-021`)

The UAS evaluation demo intentionally runs on dedicated **Staging** (`https://zenqua-app.vercel.app` + `https://zenqua-web-production.up.railway.app` + `zenqua-staging`, `DEC-021` Option A). Promoting ZenQua to a real public **Production** environment requires ALL items below before flipping `APP_ENV=production`:

1. **Separate Supabase Production Project (`DEC-018`):** Create an independent Supabase Production project (zero shared users or data with Staging), run [`infra/supabase/bootstrap-roles.sql`](../infra/supabase/bootstrap-roles.sql) with brand-new random passwords for `zenqua_migrator` and `zenqua_app_runtime`, disable Data API (`PGRST002`), enable asymmetric `ES256` JWT Signing Keys, and enable managed Daily Backups / PITR.
2. **Mandatory Custom SMTP (`DEC-020`):** Configure a verified transactional SMTP provider (Resend / Brevo) with verified SPF + DKIM + DMARC sender domain in Supabase Production Auth and enable email confirmation (no `[DEMO MODE — Email Not Sent]` fallback in Production).
3. **Production TLS Verification (`Risk S-09`):** Supply the official Supabase Root CA bundle (`PGSSLROOTCERT` / `sslmode=verify-full`) instead of `uselibpqcompat=true&sslmode=require` on Production `DIRECT_URL` and `DATABASE_URL`.
4. **Immutable Migration Promotion (ZERO Demo Seed):** Run `pnpm --filter @zenqua/api prisma:migrate:deploy` twice against Production `DIRECT_URL` (`zenqua_migrator`, port `5432`). **NEVER** run `prisma:seed` against Production (`APP_ENV=production` refuses with `exit 1`).
5. **Dedicated Production Hosts & Monitoring:** Provision separate Railway Production (`APP_ENV=production`, `WEB_ORIGIN=https://<prod-web-domain>`) and Vercel Production (`NEXT_PUBLIC_APP_ENV=production`, `NEXT_PUBLIC_API_BASE_URL=https://<prod-api-domain>/api/v1`) services, attach external uptime monitoring on `/api/v1/health` and `/api/v1/health/ready` (60s interval), and execute Section 3 post-deploy smoke + `scripts/verify-staging.mjs --require-jwt` adapted to Production env before opening traffic.
