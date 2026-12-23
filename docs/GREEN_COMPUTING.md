# ZenQua — Green Computing & Sustainable AI Engineering Baseline

**Phase:** Phase 9 Live Cloud Staging & UAS Final Measured Baseline (2026-12-12)  
**Policy Rule (`AGENTS.md` §10, `DEC-023`, `R-12`):** Report **strictly measurable technical metrics and verified engineering controls only**. Never fabricate energy (`kWh`), carbon (`CO2e`), or monetary (`Rp`) savings without verified measurement methodology.

---

## 1. Sustainable AI Controls (Server-Side Groq Gateway — Phase 6B & 7)

| Control | Implementation | Configured Default (Env-Overridable) | Measurable Purpose |
|---|---|---|---|
| **Lightweight Production MoE Model** | `GROQ_MODEL` verified directly against active account catalog (`/openai/v1/models`) | `openai/gpt-oss-20b` (21B total / 3.6B active MoE) with `reasoning_effort: 'low'` | Lower compute footprint and latency than 120B flagship models (`1,426 ms` observed in live Groq smoke test). |
| **Zero Passive AI Calls** | `GET /dashboard` and `GET /recommendations` NEVER call Groq | Only explicit user chat messages (`POST /chat/sessions/:id/messages`) and explicit `POST /recommendations/refresh` trigger inference | Eliminates redundant inference on page renders, reloads, and navigation. |
| **Lock-Free Warm-Cache Recommendation Reads (`PERF-B-2/4`)** | PostgreSQL cached `recommendations` rows (`expiresAt = now + 6h`) checked lock-free first before double-checked `pg_advisory_xact_lock` + batched `createManyAndReturn`; invalidated on reading/goal mutations | `6` hours TTL | Reduced `/dashboard` concurrent `p99` tail latency by **17.6%** (`865.40 ms -> 712.68 ms`) under 20-way concurrent load and eliminated redundant lock contention. |
| **Bounded Input, History & Output Tokens** | Enforced in `TirtaAiService` & `GroqGatewayService` | Max user message `600` chars; history window `6` turns; `max_completion_tokens: 768`; compact anonymized JSON context (zero raw tables/PII) | Caps token consumption per call (`1,286` prompt + `341` completion tokens observed live). |
| **Account-Aligned Multi-Layer Quotas + In-Flight Reservation (`PERF-B-1`)** | `AiResilienceService.tryReserveHouseholdDaily` + PostgreSQL `ai_usage_logs` daily count | User hourly `15`, household daily `30`, global daily `200`, max concurrent `3` (calibrated to observed Free-tier ceiling: `1,000 RPD` / `8,000 TPM`) | Prevents concurrent bursts from overrunning household daily AI budgets; avoids wasted upstream quota. |
| **Zero Retry Storms & Circuit Breaker** | HTTP `429` honors `Retry-After` with `0` retries; timeout falls back immediately; `5xx` max `1` bounded retry; invalid JSON max `1` correction retry; circuit opens after `3` consecutive failures (`60s` cooldown); non-2xx response bodies canceled immediately | `AI_CIRCUIT_BREAKER_THRESHOLD=3`, `AI_CIRCUIT_BREAKER_COOLDOWN_MS=60000` | Eliminates wasted CPU/socket/network retries during outages; falls back instantly to deterministic Bahasa Indonesia rules. |
| **Connection-Pool Friendly Execution** | External Groq HTTP fetch runs **outside** PostgreSQL interactive transactions; post-`sendMessage` quota stats folded into Phase 2 tx (eliminating 3rd RLS tx) | `DB_POOL_MAX=10` | Prevents idle-in-transaction connection starvation and cuts 1 full DB round-trip per chat turn. |
| **User-Facing Transparency (`DEC-023`)** | Screen 18 **`Efisiensi & AI`** panel on Web & Mobile (`GET /api/v1/ai/quota-status`) | Live mode, model ID, daily quota used/remaining, 24h calls/fallbacks/tokens/avg latency | Verified live in Chrome (`0` fabricated `kWh`/`CO2` strings); transparent technical telemetry only. |

---

## 2. Phase 7 Measured Backend Load Benchmark (Local Docker PostgreSQL + FORCE RLS)

Executed against compiled NestJS (`apps/api/dist/main.js`, `DB_POOL_MAX=10`, full ES256 JWKS verification + `zenqua_app_runtime` `NOBYPASSRLS` + `FORCE RLS` + Migration `0004` against seeded `zenqua_local` `Household A`): **`960` total requests** (`120` requests × `8` endpoints at `concurrency = 20`).

### Before vs. After Phase 7 Lock-Free Warm-Cache Optimization (`water-intelligence.service.ts`)
- **`GET /dashboard` (20-way concurrent aggregate):**
  - **Before** (unconditional `pg_advisory_xact_lock` on warm cache): `p95 = 696.12 ms`, **`p99 = 865.40 ms`**, `0.00%` errors.
  - **After** (lock-free warm-cache fast path + double-checked lock + `14d` `precomputedIntel` reuse + `createManyAndReturn`): `p95 = 704.28 ms`, **`p99 = 712.68 ms`** (**`-152.72 ms` / `-17.6%` p99 tail latency improvement**), `0.00%` errors.
- **`GET /alerts` (Phase 7 lightweight `computeMeterBaselines` — skipping full household daily series & forecast):** `p50 = 191.63 ms`, **`p95 = 214.50 ms`**, `p99 = 222.27 ms`, `103.8 RPS`, `0.00%` errors (previously ran full `computeHouseholdIntelligence`).

### Final Phase 7 Concurrent Benchmark Table (`concurrency = 20`, `120 req/endpoint`)

| Endpoint | PRD §6.6 Target | `p50` | `p95` | `p99` | Avg Payload | Throughput | Error Rate | Status |
|---|---:|---:|---:|---:|---:|---:|---:|---|
| `GET /api/v1/me` | `p95 < 500 ms` | `160.83 ms` | **`287.62 ms`** | `304.44 ms` | `446 B` | `108.5 RPS` | `0.00%` | **PASS** |
| `GET /api/v1/households/:hid/meters` | `p95 < 500 ms` | `150.95 ms` | **`162.15 ms`** | `171.53 ms` | `791 B` | `133.0 RPS` | `0.00%` | **PASS** |
| `GET /api/v1/households/:hid/readings` | `p95 < 500 ms` | `157.20 ms` | **`173.23 ms`** | `182.85 ms` | `6,951 B` | `127.3 RPS` | `0.00%` | **PASS** |
| `GET /api/v1/households/:hid/alerts` | `p95 < 500 ms` | `191.63 ms` | **`214.50 ms`** | `222.27 ms` | `2,702 B` | `103.8 RPS` | `0.00%` | **PASS** |
| `GET /api/v1/ai/quota-status` | `p95 < 500 ms` | `127.29 ms` | **`154.11 ms`** | `171.83 ms` | `511 B` | `149.0 RPS` | `0.00%` | **PASS** |
| `GET /api/v1/households/:hid/dashboard?period=14d` | `p95 < 800 ms` | `667.57 ms` | **`704.28 ms`** | `712.68 ms` | `8,096 B` | `30.1 RPS` | `0.00%` | **PASS** |
| `GET /api/v1/households/:hid/analytics?period=30d` | `p95 < 800 ms` | `642.97 ms` | **`683.64 ms`** | `698.25 ms` | `8,325 B` | `30.6 RPS` | `0.00%` | **PASS** |
| `GET /api/v1/households/:hid/reports/summary` | `p95 < 800 ms` | `653.14 ms` | **`709.99 ms`** | `714.11 ms` | `8,334 B` | `30.3 RPS` | `0.00%` | **PASS** |

*(Honest scope note: Measured on local Windows 11 host + Docker PostgreSQL 16 (`localhost:5433`, loopback RTT); Staging/Production cloud network latency will be re-verified during Phase 8.)*

---

## 3. Frontend & Mobile Efficiency Controls & Measurements (`DEC-024` Amended)

| Surface | Control & Phase 7 Optimization | Measured Value (Final Neutral Build) | Target / Budget |
|---|---|---|---|
| **Web Core Web Vitals — Landing (`/`)** | Live Chrome DevTools (`1440×900`, production `next start`) | **`LCP = 256 ms`**, **`CLS = 0`**, `FCP = 256 ms`, `TTFB = 106 ms`, `DOMContentLoaded = 152.3 ms` | `LCP <= 2,500 ms`, `CLS <= 0.1` (**PASS**) |
| **Web Core Web Vitals — Dashboard (`/dashboard`)** | Live Chrome DevTools (`1440×900`, authenticated fresh reload) | **`LCP = 184 ms`**, **`CLS = 0.028`**, `FCP = 120 ms`, `TTFB = 3.8 ms`, `DOMContentLoaded = 46.1 ms` | `LCP <= 2,500 ms`, `CLS <= 0.1` (**PASS**) |
| **Web Static JS & CSS Footprint** | Zero Three.js/R3F (~180–200 KB avoided), zero external webfont CDNs, Server Component `layout.tsx` metadata | JS: `35` chunks, `997,713 B` raw / **`323,316 B` (`315.74 KB`) gz** (max chunk `70.58 KB` gz); CSS: `1` file, `21,362 B` raw / **`4,898 B` (`4.78 KB`) gz** | Lean App Router bundle (**PASS**) |
| **Web Underwater Shader (`apps/web`)** | Single-pass raw WebGL2 GLSL (`water-shader.ts`), **root viewport-fixed canvas across routes**, analytical `noised` surface + `3×3` organic caustics, lazy WebGL2 init ONLY when `!powerSaver` (`DEC-024` 2nd Amendment) | `18,858 B` raw / **`6,104 B` (`5.96 KB`) gz**; `avg 16.67 ms` (`~60 FPS`) desktop `1.5×` & Chrome mobile `390×844` `1.0×` | `<= 8 KB` gz (`DEC-024`) (**PASS**) |
| **Mobile Underwater Shader (`apps/mobile`)** | Native Flutter `FragmentProgram` (`shaders/underwater.frag`) **root-mounted across all routes** (`ZenQuaApp.builder`), analytical `noised` surface + single-pass `3×3` organic caustics, lazy load when `!powerSaver && !reduceMotion`, single reusable `_shader`, `ValueNotifier<int>` repaint (zero `setState` rebuilds), monotonic microsecond delta-time (`DEC-024` 2nd Amendment) | `9,281 B` raw / **`3,375 B` (`3.30 KB`) gz** source (`104,272 B` compiled release asset inside `60,757,112 B` `app-release.apk`) | `<= 8 KB` gz (`DEC-024`) (**PASS**) |
| **Mobile Rendering & Network Waterfall** | `RepaintBoundary` + `TextPainter.dispose()` on `HydrologicalChart`, parallel `.wait` fetches (`HouseholdSettings`, `Assistant`, `Analytics`), cached `_meters` across filter changes, `ref.onDispose(dio.close)`, solid `Card` & `OceanSectionHeader` over root shader, Staging release APK compiled (`2026-12-23`) | `flutter analyze` `0` issues; `25/25` tests PASS; `app-release.apk` = `60,757,112 B` (`57.9 MB`) | Verified (`PASS`; physical handset Impeller GPU frame profiling pending device) |
| **Frame Rate, Auto-Pause & `Hemat Baterai`** | Web & Mobile (`DEC-024` 2nd Amendment): native VSync (Web adaptive DPR `<= 1.0` mobile/touch, `<= 1.5` desktop, `0.72×` thermal scale; Mobile zero-`setState` `ValueNotifier`), background/hidden-tab pause, `@media print` hide (Web), `prefers-reduced-motion` / `disableAnimations`, instant **`Hemat Baterai`** toggle | Verified in live Chrome (`avg 16.67 ms` / `p95 17.1 ms` mobile `390×844`; `data-water-mode="live"` <-> `"power-saver"`) + Flutter `25/25` tests & release APK compile | Smooth VSync + auto-pause (**PASS**) |
| **Operate / Daily Monitoring Screens (5–18)** | Web & Mobile (`DEC-024` 2nd Amendment): shared root underwater canvas renders behind translucent navigation/headers (`OceanSectionHeader`, `.page-header`) while `.card`/`Card`/tables/forms/charts stay 100% solid WCAG 2.2 AA; zero polling timers, pagination (`20/page`), narrow Prisma `select` projections, bounded `Intl.DateTimeFormat` cache (`<= 64`) | `0` polling timers; `0` console errors; `0` failed network requests (`336` Phase 7 + Chrome post-amendment checks); physical mobile battery telemetry unmeasured | `AGENTS.md` §10 (**PASS**) |

---

## 4. Live Observed Groq Account Baseline (Phase 7 & Phase 8 Staging Smoke Checks)

- **Endpoint:** `POST https://api.groq.com/openai/v1/chat/completions` (`openai/gpt-oss-20b`, `reasoning_effort='low'`, strict `json_schema`)
- **Phase 7 Smoke:** `1,426 ms`, `1,286` prompt + `341` completion tokens (`1,627` total)
- **Phase 8 Live Staging (`zenqua-staging`, `TIRTA_CHAT`):** `1,233 ms`, `823` prompt + `163` completion tokens (`986` total, `fallbackUsed: false`)
- **Observed Account Headers:** `x-ratelimit-limit-requests = 1000` (RPD), `x-ratelimit-limit-tokens = 8000` (TPM)

---

## 5. Phase 9 Live Cloud Staging Measurements (Railway Southeast Asia + Vercel Edge + Supabase `ap-southeast-1`)

Measured live on **2026-12-12** over public HTTPS from Indonesia to **Railway Southeast Asia** (`https://zenqua-web-production.up.railway.app`, co-located with Supabase Staging `ap-southeast-1`) and **Vercel Edge** (`https://zenqua-app.vercel.app`):

### 5.1 Live Cloud WAN Latency (`n = 10` per endpoint after 1 warmup, `70` total requests, `0%` errors)

| Live Cloud Endpoint | `p50` | `p95` | `p99` | Avg Payload | Errors |
|---|---:|---:|---:|---:|---:|
| `GET https://zenqua-web-production.up.railway.app/api/v1/health` | `27.4 ms` | **`96.5 ms`** | `96.5 ms` | `198 B` | `0/10` |
| `GET https://zenqua-web-production.up.railway.app/api/v1/health/ready` *(live PG 17.12 query)* | `26.7 ms` | **`49.1 ms`** | `49.1 ms` | `225 B` | `0/10` |
| `GET https://zenqua-web-production.up.railway.app/api/v1/openapi.json` | `34.6 ms` | **`88.2 ms`** | `88.2 ms` | `28,087 B` | `0/10` |
| `GET https://zenqua-web-production.up.railway.app/api/v1/me` *(fail-closed `401`)* | `23.2 ms` | **`34.5 ms`** | `34.5 ms` | `171 B` | `0/10` |
| `GET https://zenqua-app.vercel.app/` *(Landing SSR HTML)* | `30.7 ms` | **`106.7 ms`** | `106.7 ms` | `19,096 B` | `0/10` |
| `GET https://zenqua-app.vercel.app/auth/sign-in` | `33.1 ms` | **`39.2 ms`** | `39.2 ms` | `10,560 B` | `0/10` |
| `GET https://zenqua-app.vercel.app/help` *(Screen 18)* | `29.2 ms` | **`38.1 ms`** | `38.1 ms` | `12,715 B` | `0/10` |

*(Co-location impact: running Railway in `Southeast Asia` next to Supabase `ap-southeast-1` reduced `/api/v1/health/ready` WAN `p95` from `267.8 ms` host-to-SG in Phase 8 down to **`49.1 ms`**.)*

### 5.2 Live Cloud Browser Core Web Vitals (Chrome DevTools Isolated Context on `https://zenqua-app.vercel.app`)

- **Desktop `1440×900` Cold Load (`/`):** **TTFB `25.8 ms`** (`103.5 ms` from `navigationStart`), **FCP `288.0 ms`**, **LCP `288.0 ms`** (`<= 2,500 ms` target — PASS), **CLS `0.0000`** (`<= 0.1` target — PASS), **DOMContentLoaded `260.4 ms`**, **Load `294.1 ms`**, `transferSize = 6,064 B` over HTTP/2 (`h2`).
- **DPR Clamping Proof on Mobile `3×` Display (`390×844`, `DEC-024`):** Underwater `<canvas>` backing buffer measured `585×2063` for `390×1376` CSS px -> exact **`1.5×` DPR cap enforced**.
- **`Hemat Baterai` Toggle Proof:** Verified live toggle `data-water-mode="live"` <-> `"power-saver"` <-> `"live"`, canvas hidden & WebGL2 context released cleanly with **`0` console errors** and **`0` CSP/CORS violations** across `125` browser requests (`97 × 200`, `28 × 304`, `0 >= 400`).
- **Unmeasured / Intentionally Omitted (`R-12`):** Server watt-hours (`kWh`), hardware embodied carbon (`CO2e`), physical mobile device GPU/battery drain, and household monetary water-bill savings (`Rp`) are **NOT measured** and therefore **NEVER claimed** anywhere in ZenQua.
