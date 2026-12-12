# ZenQua — Environment & Deployment Configuration Matrix

**Baseline:** Phase 9 Live Cloud Staging & Production Promotion Readiness (`0.8.0-rc1`, 2026-12-12 — `DEC-010`, `DEC-013`, `DEC-015`, `DEC-018`, `DEC-020`, `DEC-021`, `DEC-025`)  
**Live Cloud Staging URLs (Verified 2026-12-12):**
- **Web Staging (Vercel):** https://zenqua-app.vercel.app
- **API Staging (Railway Southeast Asia):** https://zenqua-web-production.up.railway.app (`environment: "staging"`)
- **GitHub Repository & CI:** https://github.com/AwakenedFata/zenqua-web (CI `4/4` green incl. `macos-latest` iOS `DEC-010`)
- **Supabase Staging:** `zenqua-staging` (`lsoyzvlntetppmhchhyn`, `ap-southeast-1`, PG `17.12`, Data API disabled)

**Companion Files:** [`infra/supabase/bootstrap-roles.sql`](../supabase/bootstrap-roles.sql) · [`infra/supabase/STAGING_RUNBOOK.md`](../supabase/STAGING_RUNBOOK.md) · [`scripts/verify-staging.mjs`](../../scripts/verify-staging.mjs) · [`apps/api/Dockerfile`](../../apps/api/Dockerfile) · [`railway.json`](../../railway.json) · [`apps/web/vercel.json`](../../apps/web/vercel.json) · [`infra/deployment/render.yaml`](render.yaml) · [`docs/RUNBOOK.md`](../../docs/RUNBOOK.md) · [`.github/workflows/ci.yml`](../../.github/workflows/ci.yml)

---

## 1. Four-Environment Isolation Matrix

| Dimension | `local` | `test` (Local / CI) | `staging` (`DEC-018` Option A — **LIVE VERIFIED**) | `production` (`DEC-018` Option A — Phase 9) |
|---|---|---|---|---|
| **`APP_ENV` / `NODE_ENV`** | `local` / `development` | `test` / `test` | `staging` / `production` (cloud) or `development` (local-to-staging) | `production` / `production` |
| **PostgreSQL Store** | Local Docker Compose (`zenqua_local`, port `5433`) | Local Docker / CI Postgres (`zenqua_test`) | Dedicated **Supabase Staging** (`zenqua-staging`, PG `17.12`, verified Phase 8) | Dedicated **Supabase Production** project (zero shared data) |
| **Prisma `DIRECT_URL`** | `zenqua_migrator` on `localhost:5433` | `zenqua_migrator` on `localhost:5433` / `5432` (CI) | `zenqua_migrator.<ref>` via Supavisor Session Pooler port `5432` (`?uselibpqcompat=true&sslmode=require`, NEVER port `6543`) | Production `zenqua_migrator` on port `5432` (direct IPv6 or session pooler + Root CA `sslmode=verify-full`) |
| **Runtime `DATABASE_URL`** | `zenqua_app_runtime` (`NOBYPASSRLS`) | `zenqua_app_runtime` (`NOBYPASSRLS`) | `zenqua_app_runtime.<ref>` (`NOBYPASSRLS`, non-owner, zero DDL, verified Group C1–C3) | Production `zenqua_app_runtime` (`NOBYPASSRLS`, non-owner, zero DDL) |
| **Supabase Auth** | Local ES256 stub or Staging Auth | Ephemeral ES256 test JWKS | Staging Supabase Auth (`GoTrue v2.199.0`, `ES256` JWKS verified live) | Production Supabase Auth (independent users & asymmetric JWT keys) |
| **Supabase Data API** | N/A | N/A | **DISABLED** (`DEC-013`, verified `HTTP 503 PGRST002` + Group C3 `0` grants) | **DISABLED** (`DEC-013`) |
| **Transactional Email (`DEC-020`)** | Optional Mailpit (`--profile mail`) | Mocked / disabled | Custom SMTP (recommended) or `SMTP_CONFIGURED=false` (`[DEMO MODE — Email Not Sent]`) | **Mandatory Custom SMTP** (Resend/Brevo + SPF/DKIM) |
| **Demo Seed Data (`DEC-021` Option A)** | Allowed (`APP_ENV=local`) | Fixtures only | **Approved UAS Demo Host (`APP_ENV=staging`)** — seeded & verified | **STRICTLY FORBIDDEN** (hard guard verified exiting `1`) |
| **Groq AI (`DEC-004`)** | Env-driven (`openai/gpt-oss-20b`) | Mocked failure modes | **`AI_ENABLED=true` (`openai/gpt-oss-20b`, live verified Phase 8)** | `AI_ENABLED=true` with verified production daily budget |
| **CORS `WEB_ORIGIN`** | `http://localhost:3000` | `http://localhost:3000` | Staging Web origin allowlist (never `*`) | Production Web origin allowlist (never `*`) |

---

## 2. Release Candidate Cloud Deployment Steps (When External Cloud Accounts Are Connected)

### 2.1 Backend API (`apps/api` — Docker Container on Render / Railway / Fly.io)
1. **Run migrations explicitly BEFORE starting new container version** (`DEC-015` — never run migrations inside multi-replica startup):
   ```powershell
   pnpm --filter @zenqua/api prisma:validate
   pnpm --filter @zenqua/api prisma:migrate:deploy
   ```
2. **Container Build & Runtime:**
   - Dockerfile: [`apps/api/Dockerfile`](../../apps/api/Dockerfile) (context: repository root `.`, non-root user `zenqua`, built-in `HEALTHCHECK` on `/api/v1/health`).
   - Declarative Render blueprint: [`infra/deployment/render.yaml`](render.yaml) (fill `sync: false` secrets exclusively in the host Dashboard — never in Git).
   - Required Staging host variables: `APP_ENV=staging`, `NODE_ENV=production`, `DATABASE_URL` (`zenqua_app_runtime`), `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_JWT_ISSUER`, `SUPABASE_JWKS_URL`, `GROQ_API_KEY`, `WEB_ORIGIN=https://<staging-web-domain>`, `API_PUBLIC_URL=https://<staging-api-domain>`.
3. **Post-Deploy Verification:**
   ```powershell
   node scripts/verify-staging.mjs --require-jwt
   ```

### 2.2 Web App (`apps/web` — Vercel)
1. Connect GitHub repository to Vercel with **Root Directory = `apps/web`**.
2. Configure **only the 4 public variables** in Vercel Project Settings -> Environment Variables (never place `GROQ_API_KEY` or `DATABASE_URL` in Vercel):
   - `NEXT_PUBLIC_APP_ENV=staging`
   - `NEXT_PUBLIC_API_BASE_URL=https://<staging-api-domain>/api/v1`
   - `NEXT_PUBLIC_SUPABASE_URL=https://<staging-project-ref>.supabase.co`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY=<sb_publishable_key>`
3. Add `https://<staging-web-domain>/**` to Supabase Staging **Authentication -> URL Configuration -> Redirect URLs** and update `WEB_ORIGIN` on the API host to `https://<staging-web-domain>`.

### 2.3 Mobile App (`apps/mobile` — Android APK & macOS CI iOS Build `DEC-010`)
- **Android Staging Build:**
  ```powershell
  Push-Location apps\mobile
  flutter build apk --release `
    --dart-define=APP_ENV=staging `
    --dart-define=API_BASE_URL=https://<staging-api-domain>/api/v1 `
    --dart-define=SUPABASE_URL=https://<staging-project-ref>.supabase.co `
    --dart-define=SUPABASE_ANON_KEY=<sb_publishable_key>
  Pop-Location
  ```
- **iOS Compilation Verification (`DEC-010`):** Pushing to GitHub (`origin`) triggers `.github/workflows/ci.yml` job `flutter-ios` on `macos-latest` (`flutter build ios --no-codesign`).

---

## 3. Migration Promotion Gate (`DEC-015`, `DEC-018`)

1. Generate immutable SQL migrations locally against Docker PostgreSQL (`pnpm --filter @zenqua/api prisma:migrate:dev`).
2. Verify migrations cleanly in CI against a fresh PostgreSQL 16 container (`.github/workflows/ci.yml`).
3. Deploy via `prisma migrate deploy` using `DIRECT_URL` (`zenqua_migrator`) on **Supabase Staging** (verified `0001`–`0004` + idempotency pass in Phase 8) and run `node scripts/verify-staging.mjs --require-jwt` (`7/7 PASS`).
4. Promote the exact same committed migration directory (`apps/api/prisma/migrations/*`) to **Supabase Production** in Phase 9 following [`docs/RUNBOOK.md`](../../docs/RUNBOOK.md) Section 4.
