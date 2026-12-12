# ZenQua — Testing Strategy & Verification Commands

**Phase:** Phase 7 Full QA, Security, Performance & Cross-Platform Parity Baseline (2026-12-09 — `119` Automated Tests + `91.72%` V8 Critical Domain Coverage + Live Chrome E2E/CWV + Identical-Account Web vs. Mobile Parity)  
**Companion Docs:** [`docs/ARCHITECTURE.md`](ARCHITECTURE.md) · [`docs/SECURITY.md`](SECURITY.md) · [`docs/API.md`](API.md) · [`docs/GREEN_COMPUTING.md`](GREEN_COMPUTING.md) · [`docs/platform-parity.md`](platform-parity.md) · [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) · [`infra/supabase/STAGING_RUNBOOK.md`](../infra/supabase/STAGING_RUNBOOK.md)

---

## 1. Test Pyramid & Quality Bar

| Layer | Target Share | Scope | Frameworks & Tools | Active From |
|---|---|---|---|---|
| **Static Checks & Secret Hygiene** | Always-on gate | Formatting, lint, strict TS, Dart strict analyzer, Prisma schema validation, Impeccable Web anti-pattern detect, secret scan, dependency audit | Prettier, ESLint 9, `tsc --noEmit`, `flutter analyze`, `prisma validate`, `impeccable detect`, `scripts/check-secrets.mjs`, `pnpm audit` | **Phase 2–7** |
| **Small / Unit Tests** | ~80% | Pure validation, env/HTTPS/placeholder guards, token/contract guards, single-glossary copy parity (`packages/copy-catalog/id.json` vs Web & Flutter), safe error & CSV filename sanitization, decimal volume math (`DEC-009`), Phase 6A usage/forecast/anomaly/CSV rules (`DEC-025`), Phase 6B PII sanitizer & guardrails | Vitest 5 + `@vitest/coverage-v8` (`packages/*`, `apps/api`, `apps/web`), `flutter test` (`apps/mobile`) | **Phase 2–7** |
| **Medium / Integration & Widget Tests** | ~15% | Fastify HTTP boundary (`app.inject`), real Docker PostgreSQL role & readiness checks, Phase 3+7 RLS Groups A–D & BOLA/IDOR (`DEC-013`/`DEC-019`, Migration `0004` email binding & private chat RLS), Phase 6A analytics/calibration/CSV endpoints, Flutter Android/iOS/Tablet adaptive widget tests (`TargetPlatform.android`, `TargetPlatform.iOS`, **`1.3x` & `2.0x` text scaling** zero-overflow), Phase 6B Groq failure-mode tests | Vitest 5 + Fastify `app.inject()` + Docker PostgreSQL 16 (`zenqua_test`); Flutter `flutter_test` + fake Dio `HttpClientAdapter` | **Phase 2–7** |
| **Large / E2E, Load & Cross-Platform Parity** | ~5% | Full live Chrome DevTools E2E + CWV (`LCP`/`CLS`/`TTFB`) + CSP + WCAG 2.2 AA (`1440×900` & `390×844`), concurrent backend `p50`/`p95`/`p99` benchmark (`960` requests at `concurrency=20`), identical-account live Web vs. Flutter parity (`sari@demo.zenqua.local`), plus Staging verification (`scripts/verify-staging.mjs`) & macOS iOS CI (`DEC-010`) | Chrome DevTools MCP (Phase 4 & 7), Node load harness, Flutter live Dio parity test, `macos-latest` iOS CI (Phase 8) | **Phase 4–8** |

---

## 2. Local Verification Commands (Windows PowerShell 5.1 & POSIX)

### Start Local PostgreSQL (Required for DB Readiness & Integration Tests)
```powershell
pnpm db:up
```

### Node / TypeScript Workspace (`packages/*`, `apps/api`, `apps/web`)
```powershell
pnpm format:check
pnpm lint
pnpm build
pnpm typecheck
pnpm test
pnpm audit:deps
node scripts/check-secrets.mjs
.\.agent\skills\impeccable\scripts\impeccable.cmd detect --json apps\web\src
```

### Critical Domain Coverage Measurement (`apps/api` — `@vitest/coverage-v8`)
```powershell
pnpm --filter @zenqua/api exec vitest run --coverage --coverage.provider=v8 --coverage.reporter=json-summary --coverage.reporter=text
```

### Prisma 7 Validate, Migrate Deploy, Generate & Guarded Local Seed (`apps/api`)
```powershell
$env:DIRECT_URL = 'postgresql://zenqua_migrator:zenqua_local_migrator_pass@localhost:5433/zenqua_local?schema=public'
pnpm --filter @zenqua/api prisma:validate
pnpm --filter @zenqua/api prisma:migrate:deploy
pnpm --filter @zenqua/api prisma:generate

# Deploy identical migrations (0001..0004) to isolated test DB before running Groups A-D
$env:DIRECT_URL = 'postgresql://zenqua_migrator:zenqua_local_migrator_pass@localhost:5433/zenqua_test?schema=public'
pnpm --filter @zenqua/api prisma:migrate:deploy

# Run idempotent local demo seed (refuses APP_ENV=production; seeds 10+ intervals & 1 idempotent OPEN alert per K-3)
$env:APP_ENV = 'local'
pnpm --filter @zenqua/api prisma:seed
```

### Live Supabase Staging Verification *(Run ONLY after filling Staging credentials in `.env`)*
```powershell
# Runs Group C catalog audit (incl. 3-arg accept_household_invitation), HTTP Data API denial probes (/rest/v1/*), and JWKS + /me smoke test
node scripts/verify-staging.mjs
```
*(See [`infra/supabase/STAGING_RUNBOOK.md`](../infra/supabase/STAGING_RUNBOOK.md) for prerequisite role bootstrap and risk checks.)*

### Flutter Mobile Workspace (`apps/mobile`)
```powershell
Push-Location apps/mobile
flutter pub get
flutter analyze
flutter test --reporter expanded
flutter build apk --debug
Pop-Location
```

*(Native iOS compilation `flutter build ios --no-codesign` requires macOS + Xcode and runs automatically in the `flutter-ios` job on `macos-latest` in `.github/workflows/ci.yml` per `DEC-010` Option A. On Windows when repo `D:\` and Pub Cache `C:\` span drives, `kotlin.incremental=false` in `apps/mobile/android/gradle.properties` prevents Kotlin 2.x cross-drive relative-path cache failures.)*

---

## 3. Phase 2–7 Verified Automated Test Inventory (`119` Automated Tests: `95` Node + `24` Flutter)

| Workspace | Test File | Count | What It Verifies |
|---|---|---:|---|
| `@zenqua/design-tokens` | `packages/design-tokens/src/index.test.ts` | 2 | Canonical token sync (`tokens.json` WCAG values) & `DEC-024` shader bounds |
| `@zenqua/api-contract` | `packages/api-contract/src/index.test.ts` | 2 | OpenAPI 3.1 contract presence for all `/api/v1` paths (**`44` endpoints**) & health guard |
| `@zenqua/copy-catalog` | `packages/copy-catalog/src/index.test.ts` | 3 | 100% parity between TypeScript catalog & `id.json`, placeholder interpolation, zero forbidden developer jargon or retired copy variants |
| `@zenqua/api` | `apps/api/src/config/env.schema.test.ts` | 4 | Zod env validation, CORS allowlist, `*` rejection in staging/prod, PostgreSQL URI, **Phase 7 HTTPS & non-placeholder staging/prod URL guard (`SEC-MED-6`)** |
| `@zenqua/api` | `apps/api/src/common/filters/http-exception.filter.test.ts` | 2 | `x-request-id` CRLF sanitization & `500` error redaction |
| `@zenqua/api` | `apps/api/src/common/volume/volume.util.test.ts` | 4 | Decimal-safe `m³ -> L` (`1 m³ = 1,000 L`, zero float drift), negative/precision rejection |
| `@zenqua/api` | `apps/api/src/modules/auth/jwt-verifier.service.test.ts` | 2 | Real ES256 JWKS verification (`iss`, `aud`, `exp`, UUID `sub`, explicit asymmetric algorithms, wrong-key rejection) |
| `@zenqua/api` | `apps/api/src/modules/health/health.integration.test.ts` | 3 | Fastify `app.inject()` `/health`, `/health/ready` (200/503), `404`, headers |
| `@zenqua/api` | `apps/api/src/database/database.service.test.ts` | 1 | Live Docker Postgres (`zenqua_test`) `zenqua_app_runtime` `PrismaPg` readiness |
| `@zenqua/api` *(Group A)* | `apps/api/src/security/rls-group-a-tenant-isolation.integration.test.ts` | 6 | All 6 `DEC-013` behavioral RLS scenarios (missing ctx, A vs B unfiltered, write isolation, rollback, `Pool(max:1)` reuse, 12 concurrent requests) |
| `@zenqua/api` *(Group B)* | `apps/api/src/security/rls-group-b-bootstrap-and-non-bootstrap.integration.test.ts` | 9 | `DEC-013` bootstrap + all 4 `DEC-019` non-bootstrap paths + **Phase 7 `B9` invitation email binding (`Migration 0004`)** & **`B10` DB-layer private `chat_sessions`/`chat_messages` RLS (`Migration 0004`)** |
| `@zenqua/api` *(Group C)* | `apps/api/src/security/rls-group-c-role-privileges.integration.test.ts` | 3 | `pg_roles` / `pg_tables` / `pg_class` audit (`13/13` `ENABLE`+`FORCE RLS`, append-only `audit_logs`, `anon`/`authenticated` zero privileges, 3-arg `accept_household_invitation` execute guard) |
| `@zenqua/api` *(Group D)* | `apps/api/src/security/bola-idor-and-crud.integration.test.ts` | 5 | End-to-end ES256 JWKS CRUD + `[DEMO MODE — Email Not Sent]` + `DEC-009` reset confirmation + `11` cross-household BOLA probes (`403`) + `8` BFLA probes (`403`) + **Phase 7 `D5` wrong-email invite hijack rejection (`404`) & invalid calendar date `2026-02-30` rejection (`422`)** |
| `@zenqua/api` *(Phase 6A)* | `apps/api/src/modules/intelligence/engines/consumption.engine.test.ts` | 7 | Cumulative interval calculator, `METER_REPLACED`/`SUSPECT_RESET` breaks, sub-meter exclusion (`DEC-016`), `Catatan Langsung` vs. `Perkiraan Harian`, effective-dated day-by-day target sum (`DEC-014`), multi-meter union span, and partial-period `OVER_TARGET` honesty (`K-2`) |
| `@zenqua/api` *(Phase 6A)* | `apps/api/src/modules/intelligence/engines/forecast.engine.test.ts` | 3 | Independent `forecast_sufficiency_status` (`INSUFFICIENT` -> `null`, `LOW_CONFIDENCE`, `USABLE` decoupled from 7-interval anomaly rule) |
| `@zenqua/api` *(Phase 6A)* | `apps/api/src/modules/intelligence/engines/anomaly-calibration.benchmark.test.ts` | 3 | `DEC-014` empirical sensitivity sweep across **24** low/medium/high-flow & noise fixtures (`minAbsoluteDeltaLpd` calibrated to **`100 L/day`**, F1 = `1.000`), immutable `evidenceSnapshot`, non-diagnostic copy |
| `@zenqua/api` *(Phase 6A)* | `apps/api/src/modules/intelligence/engines/csv.util.test.ts` | 3 | `DEC-012` CSV formula-injection neutralization (`=`, `+`, `-`, `@`, `\t`, `\r`, leading-space variants), RFC 4180 quoting, max-row cap |
| `@zenqua/api` *(Phase 6A)* | `apps/api/src/modules/intelligence/engines/recommendations.engine.test.ts` | 2 | Deterministic rule-based recommendation prioritization, zero fabricated `%`/`Rp`/vendor claims, starter general guide fallback |
| `@zenqua/api` *(Phase 6A)* | `apps/api/src/modules/intelligence/water-intelligence.integration.test.ts` | 5 | End-to-end PostgreSQL + ES256 JWKS Phase 6A verification: cold-start honesty, sub-meter exclusion, automatic anomaly `Alert` creation & `PATCH`, `Laporan Pemakaian Air` summary, CSV formula neutralization + `429 Retry-After`, rule recs cache/feedback, **10** cross-household BOLA probes (`403`), and `P6A-5` 4-way concurrent cold-cache lock (`K-1`) |
| `@zenqua/api` *(Phase 6B+7)* | `apps/api/src/modules/ai/ai-safety-and-resilience.test.ts` | 5 | PII stripping from AI household context, email/phone/JWT/key scrubbing on user input, Indonesian & English output guardrails, deterministic fallback, and concurrency/rate-limit/budget/circuit-breaker bounds |
| `@zenqua/api` *(Phase 6B)* | `apps/api/src/modules/ai/groq-gateway.service.test.ts` | 6 | Mock HTTP Groq gateway failure-mode suite: `AI_ENABLED=false` (`0` calls), valid strict `json_schema` + `reasoning_effort='low'`, HTTP `429 Retry-After` (`0` retries), timeout fallback, `5xx` bounded 1-retry fallback, and invalid JSON bounded 1-correction-retry recovery/fallback |
| `@zenqua/api` *(Phase 6B+7)* | `apps/api/src/modules/ai/tirta-ai.integration.test.ts` | 4 | Full end-to-end PostgreSQL + ES256 JWKS + mock Groq HTTP suite (`P6B-1`..`P6B-4`): Tirta AI session/messages + zero PII leak (incl. **anonymized custom meter names on `phraseRecommendations`, `SEC-HIGH-1`**) + `AiUsageLog` + live `/ai/quota-status` (omitting cross-tenant fields), `429 Retry-After` fallback with core `/dashboard` `200 OK`, `AI_ENRICHED` recommendation refresh + 6h cache hit + household daily budget fallback, `6` cross-household BOLA probes (`403`) & intra-household private session isolation (`404`) |
| `@zenqua/web` | `apps/web/src/{lib/*.test.ts,components/underwater/water-shader.test.ts}` | 11 | Public env validation, typed `/api/v1` API client (`Bearer` auth, `429 Retry-After`, Indonesian error map), decimal-safe preview & formatting, and `DEC-024` shader payload (`5,802 B` / `5.67 KB` `<= 8 KB` gzipped, `<= 30 FPS`, `dpr <= 1.5`, auto-pause) |
| `zenqua_mobile` | `apps/mobile/test/core/app_env_test.dart` | 4 | `AppEnv` (`apiBaseUrl`, `supabaseUrl`, `supabaseConfigured`, URI guard) & `ZenQuaTokens` WCAG/underwater hex parity |
| `zenqua_mobile` | `apps/mobile/test/core/copy_catalog_test.dart` | 3 | **100% key-for-key & value-for-value parity** between Flutter `CopyCatalog.id` and `packages/copy-catalog/id.json`, placeholder interpolation, zero forbidden developer jargon or retired copy variants |
| `zenqua_mobile` | `apps/mobile/test/core/id_format_test.dart` | 4 | Indonesian `.`/`,` separators, `LITER`/`CUBIC_METER` formatting, decimal-safe `computeCanonicalPreviewLiters`, `WIB`/`WITA`/`WIT` timezone & date formatting |
| `zenqua_mobile` | `apps/mobile/test/core/api_client_test.dart` | 5 | `RequestIdInterceptor`, `Bearer` auth header, Indonesian error mapping, `422 RESET_CONFIRMATION_REQUIRED` parsing, CSV `Content-Disposition` filename extraction, `429 Retry-After` parsing, and **Phase 7 CSV filename path-traversal sanitization (`SEC-MED-1`)** |
| `zenqua_mobile` | `apps/mobile/test/widget_test.dart` | 8 | Screen 1 Welcome (`Data contoh`, **`Hemat Baterai`** ticker pause) -> Screen 18 `Efisiensi & AI`; Android phone (`390×844`, `1.3x` scaling, Material 3 `NavigationBar` + contextual FAB); iOS phone (`390×844`, `CupertinoTabBar` + Tab 4 interactive Tirta AI); Tablet (`840×1024`, `NavigationRail`); Screen 9 `422` adaptive Reset dialog; Screen 13 Alerts non-diagnostic copy + `Rincian Perbandingan`; Screen 16 `OWNER` (`[DEMO MODE]`) vs `MEMBER` RBAC; **Phase 7 `TextScaler.linear(2.0)` zero-overflow + `SwitchListTile.adaptive` + radio semantics across Profile, Goals, Help, and MeterForm** |

---

## 4. Phase 7 Specialized Verification Evidence

### 4.1 Critical Domain Coverage (`@vitest/coverage-v8`, Target `>= 80%`)
Measured across **16 critical backend domain, security, and AI modules** (`common/volume`, `common/filters`, `common/pagination`, `common/validation`, `config/env.schema`, `database/tenant-db`, `modules/auth/jwt-verifier`, `modules/intelligence/engines/*`, `modules/ai/{ai-resilience,ai-schemas,deterministic-fallback,groq-gateway,pii-sanitizer}`):
- **Lines:** **`91.72%`** (Target `>= 80%` — **PASS**)
- **Statements:** **`91.04%`**
- **Functions:** **`94.03%`**
- **Branches:** **`77.94%`**

### 4.2 Identical-Account Live Cross-Platform Parity (Web vs. Flutter Mobile)
Verified against the **same live compiled NestJS API (`127.0.0.1:4000/api/v1`) + Docker PostgreSQL `zenqua_local`** (`zenqua_app_runtime` `NOBYPASSRLS` + `FORCE RLS` + Migration `0004`) using identical seeded account **`sari@demo.zenqua.local` (`Household A` = `5a7105b7-0405-400e-8906-4915d2c477fa`)**:
- Flutter `ZenQuaApiService` + `id_format.dart` + `CopyCatalog` matched Web snapshot field-for-field (`1/1 PASS`): `totalLiters = "2102.500"` (`2.102,5 L` / `2,103 m³`), `dailyAverageLiters = "490.093"` (`490,1 L/hari`), `contributingMetersCount = 1`, `excludedSubMetersCount = 1`, `dataMeasurementKind = "MEASURED"` (`Catatan Langsung`), `activeTargetLitersPerDay = "450.000"` (`OVER_TARGET`), `forecastStatus = "USABLE"` (`Perkiraan Bulan Ini`, `9768.000 L`), `openAlertsCount = 1` (`740` vs `420 L/hari`), `recommendationsCount = 6`, CSV export header & rows, and Tirta AI quota (`0/30`, `openai/gpt-oss-20b`, `maxOutputTokens = 768`).

### 4.3 Live Chrome DevTools E2E, CWV & WCAG 2.2 AA Audit (`1440×900` & `390×844`)
- **Core Web Vitals:** Landing `/` (`LCP 256 ms`, `CLS 0`, `TTFB 106 ms`), authenticated Dashboard `/dashboard` (`LCP 184 ms`, `CLS 0.028`, `TTFB 3.8 ms`) — both strictly better than `LCP <= 2.5s` / `CLS <= 0.1`.
- **Security Headers:** Verified strict `Content-Security-Policy`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, and `HSTS` on live HTTP response with **`0` CSP violations**, **`0` console errors**, **`0` warnings**, and **`0` failed network requests** (`336` re-check requests).
- **Accessibility & UX Verification:** Verified `7/7` unique per-route `<title>` (WCAG 2.4.2), single `<main id="main-content">` enclosing `<h1>`, `ModalDialog` Escape + focus trap + focus restoration on `/readings` and mobile drawer (`390×844`), 2-column `.grid-12` layout on `/assistant`, unconditional `[role="log"][aria-live="polite"]` in empty state, `4`-item anomaly chart legend + SVG `<circle>` marker on `/dashboard` and `/analytics`, live CSV export (`200 text/csv`), live Tirta AI reply + HTTP `429 Retry-After` graceful deterministic fallback, live Screen 18 `Efisiensi & AI` (`0` fabricated `kWh`/`CO2`), `0px` mobile horizontal overflow, and `impeccable detect` = `[]`.

### 4.4 Pending External / Hardware Verification (Honest Disclosure)
- Physical Android/iOS device TalkBack/VoiceOver manual sweep and Impeller GPU frame profiling (no physical device or booted emulator connected to Windows host).
- `flutter build ios --no-codesign` on GitHub Actions `macos-latest` (`DEC-010`, awaiting GitHub remote `DEC-011`).
- Live Supabase Staging Auth signup/reset SMTP flows & Staging `scripts/verify-staging.mjs` (`DEC-011`, `DEC-018`, `DEC-020`).

---

## 5. Phase 6A Empirical Anomaly Threshold Calibration Evidence (`DEC-014`)

Executed via `apps/api/src/modules/intelligence/engines/anomaly-calibration.benchmark.test.ts` across **24 residential meter scenarios** (fixed relative multiplier = `1.5x`, required baseline = `7` post-reset valid intervals):

| `minAbsoluteDeltaLpd` (L/day) | TP | FP | TN | FN | Precision | Recall | F1 | Interpretation |
|---:|---:|---:|---:|---:|---:|---:|---:|---|
| `25` | 10 | 6 | 8 | 0 | `0.625` | `1.000` | `0.769` | Too noisy: false positives on normal sub-meter/studio jitter |
| `50` | 10 | 3 | 11 | 0 | `0.769` | `1.000` | `0.870` | Still produces 3 low-flow false positives |
| `75` | 10 | 2 | 12 | 0 | `0.833` | `1.000` | `0.909` | Still produces 2 low-flow false positives (`+75`/`+80 L/day`) |
| **`100` *(Selected Default)*** | **10** | **0** | **14** | **0** | **`1.000`** | **`1.000`** | **`1.000`** | **Optimal center of separation margin (`+80 L/d` max noise vs. `+120 L/d` min spike -> `±20 L/d` headroom)** |
| `120` | 10 | 0 | 14 | 0 | `1.000` | `1.000` | `1.000` | Zero headroom at lower spike boundary (`+120 L/d`) |
| `150` | 8 | 0 | 14 | 2 | `1.000` | `0.800` | `0.889` | Misses 2 genuine low-flow household spikes |
| `200` | 7 | 0 | 14 | 3 | `1.000` | `0.700` | `0.824` | Misses all 3 low-flow spikes |

`ANOMALY_MIN_ABSOLUTE_DELTA_LPD` defaults to **`100`** L/day and remains env-configurable in `apps/api/src/config/env.schema.ts`.
