# ZenQua — Phase Status & Project Baseline Tracker

**Last Updated:** 2026-12-12 (Phase 8 Live Supabase Staging + Release Candidate `0.8.0-rc1` Complete — Pending User Approval `APPROVE PHASE 8`)  
**Active Phase:** Phase 8 — **COMPLETE (STAGING DB/AUTH/AI LIVE VERIFIED & RC PACKAGED — PENDING USER APPROVAL)** *(Stopped awaiting explicit `APPROVE PHASE 8`; Phase 9 NOT started)*  
**Git Branch / Commit:** `main` (unborn — 0 commits; no remote configured)  
**Operative PRD:** [`docs/PRD.md`](PRD.md) *(takes precedence with approved ADRs over frozen [`ZenQua_PRD_Master_Prompt_Antigravity.md`](../ZenQua_PRD_Master_Prompt_Antigravity.md) where historical wording conflicts)*  
**Skill Policy Reference:** [`SKILLS.md`](../SKILLS.md)

---

## 1. Separated Phase Gate Status

| Gate Dimension | Current Status | Detail |
|---|---|---|
| **Phase 0 User Acceptance** | **`APPROVED`** | Explicitly approved (`APPROVE PHASE 0`, 2026-12-08) with `DEC-007` resolved and `DEC-008`, `DEC-010` (Option A), `DEC-015`, `DEC-017` (Option A), `DEC-018` (Option A) approved. |
| **Phase 1 User Acceptance** | **`APPROVED (Revision 2, 2026-12-08)`** | Photorealistic underwater optics, Luminous Light Apple Liquid Glass (`DEC-024`), plain-language UX copy. |
| **Phase 2 User Acceptance** | **`APPROVED (2026-12-08)`** | Monorepo & dual toolchain + `DEC-009`, `DEC-012`, `DEC-013`, `DEC-014`, `DEC-016`, `DEC-019`, `DEC-020`. |
| **Phase 3 User Acceptance** | **`APPROVED (Revision 1, 2026-12-09)`** | NestJS/Prisma 7/FORCE RLS + `DEC-022`, `DEC-023`, `DEC-024` (Amended), `DEC-025` (Option A), `ADR-005`. |
| **Phase 6A User Acceptance** | **`APPROVED (2026-12-09)`** | Deterministic Water Intelligence engines, `100 L/day` empirical anomaly calibration (`F1 = 1.000`), reports + formula-safe CSV. |
| **Phase 4 User Acceptance (+ K-1..K-3)** | **`APPROVED (2026-12-09)`** | Full 18-screen Next.js Web app + live Chrome E2E + targeted K-1..K-3 backend patch. |
| **Phase 5 User Acceptance** | **`APPROVED (2026-12-09)`** | Full 18-screen platform-adaptive Flutter Mobile app (iOS HIG fallback + Android M3 + Tablet + APK). |
| **Phase 6B User Acceptance** | **`APPROVED (2026-12-09)`** | Server-side Groq AI Gateway (`openai/gpt-oss-20b`), Tirta AI chat, Screen 18 `Efisiensi & AI`, `44/44` OpenAPI/Postman sync. |
| **Phase 7 User Acceptance** | **`APPROVED (2026-12-09)`** | Independent security/a11y/perf audits, 0 unmitigated Crit/High, Migration `0004`, `91.72%` V8 domain coverage, concurrent p95 benchmark, live Chrome CWV (`LCP 256 ms`/`184 ms`), identical-account Web vs. Mobile parity. |
| **Phase 8 Deliverables Completion** | **`COMPLETE (LIVE STAGING DB/AUTH/AI + RC 0.8.0-rc1, 2026-12-12)`** | `DEC-021` approved (**Option A** — UAS demo exclusively on Staging, Production strictly clean); live **Supabase Staging** (`zenqua-staging`, `lsoyzvlntetppmhchhyn`, PostgreSQL `17.12`, Supavisor Session Pooler `5432`) bootstrapped, debugged & hardened across 3 real PG 17 findings (`S-03`, `S-08`, `S-09`, `S-10`: fixed `bootstrap-roles.sql`, `Migration 0002`, `STAGING_RUNBOOK.md`, and `scripts/verify-staging.mjs` `PGRST002`); Migrations `0001`–`0004` deployed + idempotency pass verified (`No pending migrations to apply`); **`node scripts/verify-staging.mjs --require-jwt` = `7 PASS, 0 FAIL, 0 SKIPPED`**; `APP_ENV=production` seed guard verified refusing (`exit 1`) and `APP_ENV=staging` seeded cleanly; live Staging E2E smoke suite passed (`health`/`readiness`, ES256 `/me`, **`5/5` live cross-household BOLA `403`**, onboarding/meters/14 readings/reset `422`, dashboard `p95 338.1 ms` over WAN, anomaly alert `750` vs `420 L/day`, CSV `14` rows, `[DEMO MODE]` invite create/revoke, **live Groq `TIRTA_CHAT` `201` `fallbackUsed: false` `1,233 ms` `986` tokens** after fixing `400 json_validate_failed` retry + system prompt); Next.js Web built against `apps/web/.env.local` (`22/22` routes) & Flutter `ZenQuaApiService` live Staging smoke PASS (`1/1`); Release Candidate packaging (`apps/api/Dockerfile`, `.dockerignore`, `infra/deployment/render.yaml`, `docs/RUNBOOK.md`, `0.8.0-rc1`) created; **`120/120` automated tests PASS** (`96` Node + `24` Flutter), `0` audit vulns, `0` secrets (`427` files). *(Honest disclosure: public cloud Staging URL deployment on Render/Vercel and GitHub `origin` push for `macos-latest` iOS CI `DEC-010` remain pending user cloud/GitHub provisioning.)* Report persisted in [`docs/reports/PHASE_8_REPORT.md`](reports/PHASE_8_REPORT.md). |
| **Phase 8 User Acceptance** | **`PENDING USER APPROVAL`** | **Stopped at Phase 8 Gate awaiting explicit `APPROVE PHASE 8`** (or cloud Staging push once GitHub/Render/Vercel accounts are connected). *Phase 9 NOT started.* |

---

## 2. 10-Phase Progress Overview *(Execution Sequence Amended by `DEC-025`)*

> **Approved Execution Sequence (`DEC-025` Option A):** `Phase 0 -> 1 -> 2 -> 3 -> 6A -> 4 -> 5 -> 6B -> 7 -> 8 -> 9`

| Phase | Title | Status | Gate Approval | Report |
|---|---|---|---|---|
| **Phase 0** | Product Definition & Repository Reconnaissance | **APPROVED (Revision 5)** | **APPROVED (2026-12-08)** | [`docs/reports/PHASE_0_REPORT.md`](reports/PHASE_0_REPORT.md) |
| **Phase 1** | UX Research, Information Architecture & Design System | **APPROVED (Revision 2)** | **APPROVED (2026-12-08)** | [`docs/reports/PHASE_1_REPORT.md`](reports/PHASE_1_REPORT.md) |
| **Phase 2** | Engineering Foundation & Monorepo | **APPROVED** | **APPROVED (2026-12-08)** | [`docs/reports/PHASE_2_REPORT.md`](reports/PHASE_2_REPORT.md) |
| **Phase 3** | Backend, Database, Authentication & API Contract | **APPROVED (Revision 1)** | **APPROVED (2026-12-09)** | [`docs/reports/PHASE_3_REPORT.md`](reports/PHASE_3_REPORT.md) |
| **Phase 6A** | Water Intelligence Engine & Reports *(No Groq — `DEC-025`)* | **APPROVED** | **APPROVED (2026-12-09)** | [`docs/reports/PHASE_6A_REPORT.md`](reports/PHASE_6A_REPORT.md) |
| **Phase 4** | Web Application (Next.js) | **APPROVED** | **APPROVED (2026-12-09)** | [`docs/reports/PHASE_4_REPORT.md`](reports/PHASE_4_REPORT.md) |
| **Phase 5** | Mobile Application (Flutter) | **APPROVED** | **APPROVED (2026-12-09)** | [`docs/reports/PHASE_5_REPORT.md`](reports/PHASE_5_REPORT.md) |
| **Phase 6B** | Groq AI Gateway, Tirta AI Chat & Sustainable AI *(`DEC-025`)* | **APPROVED** | **APPROVED (2026-12-09)** | [`docs/reports/PHASE_6B_REPORT.md`](reports/PHASE_6B_REPORT.md) |
| **Phase 7** | Full QA, Security, Performance & Cross-Platform Parity | **APPROVED** | **APPROVED (2026-12-09)** | [`docs/reports/PHASE_7_REPORT.md`](reports/PHASE_7_REPORT.md) |
| **Phase 8** | Staging Deployment & Release Candidate | **COMPLETE — PENDING USER APPROVAL** | **Awaiting `APPROVE PHASE 8`** | [`docs/reports/PHASE_8_REPORT.md`](reports/PHASE_8_REPORT.md) |
| **Phase 9** | Production Launch, Monitoring & UAS Evaluation | BLOCKED *(Awaiting `APPROVE PHASE 8` & Production Services)* | — | — |

---

## 3. Verified Repository Inventory (Actual Files on Disk — Phase 8 Complete)

```text
d:\smart-water-conservation\
├── .git/                                      # Initialized Git repo (main, 0 commits, no remote)
├── .github/workflows/ci.yml                   # Parallel CI gates (secrets, Node+Postgres+Groups A-D, Android, macOS iOS)
├── .agent/skills/impeccable/                  # Verified project-scoped Impeccable v4.13.2
├── .agents/hooks.json                         # Impeccable hook configuration
├── .impeccable/                               # design.json sidecar & Phase 1 critique snapshot
├── .gitignore / .dockerignore                 # Strict secret (.env*) & container build exclusions
├── .npmrc                                     # Supply-chain hardening (ignore-scripts=true)
├── .env.example                               # Placeholder-only 4-environment config template (zero secrets)
├── .editorconfig / .prettierrc.json / .prettierignore / eslint.config.mjs
├── package.json / pnpm-workspace.yaml / pnpm-lock.yaml
├── README.md                                  # Clean-clone setup guide
├── AGENTS.md / SKILLS.md / PRODUCT.md / DESIGN.md
├── ZenQua_PRD_Master_Prompt_Antigravity.md    # Frozen original input specification (untouched, 68,576 B)
├── underwater.avif                            # User-provided underwater reference (untouched, 19,396 B)
├── scripts/
│   ├── check-secrets.mjs                      # Workspace secret & .env hygiene scanner (427 files scanned, 0 findings)
│   └── verify-staging.mjs                     # Live Supabase Staging verifier (7/7 PASS live on zenqua-staging)
├── apps/
│   ├── api/                                   # NestJS 12 ESM + Fastify 5 + Prisma 7.10.1 (0.8.0-rc1, Dockerfile, 13 tables, Migrations 0001..0004 verified on PG 16 & Supabase PG 17.12, 44 endpoints, 78 tests)
│   ├── web/                                   # Next.js 16.5.1 App Router + React 19 (18 screens, 20 route metadata layouts, strict CSP, apps/web/.env.local verified build, 11 tests)
│   └── mobile/                                # Flutter 3.47.2 / Dart 3.13.2 (18 screens, 24 tests PASS, live Staging smoke PASS, app-debug.apk 230.82 MB)
├── packages/
│   ├── config/                                # Shared strict TypeScript & ESLint configs (@zenqua/config)
│   ├── copy-catalog/                          # Single authoritative Bahasa Indonesia glossary (@zenqua/copy-catalog)
│   ├── design-tokens/                         # Canonical WCAG 2.2 AA design tokens (@zenqua/design-tokens)
│   └── api-contract/                          # OpenAPI 3.1 contract (44 endpoints) & TS guards (@zenqua/api-contract)
├── infra/
│   ├── docker/                                # docker-compose.yml (Postgres 16 port 5433 + Mailpit) & 01-init-roles.sql
│   ├── supabase/                              # bootstrap-roles.sql (PG 17 hardened) & STAGING_RUNBOOK.md (Risks S-01..S-10)
│   └── deployment/                            # README.md (4-env matrix) & render.yaml (declarative Staging API blueprint)
└── docs/
    ├── PRD.md / DECISIONS.md / PHASE_STATUS.md / ARCHITECTURE.md / SECURITY.md / RUNBOOK.md / API.md / TESTING.md / GREEN_COMPUTING.md / platform-parity.md
    ├── ADR/                                   # ADR-001..ADR-005
    ├── api/                                   # zenqua-v1.postman_collection.json (44/44 endpoints)
    ├── design/                                # REFERENCES.md, tokens.json, UX_ARCHITECTURE.md, UX_COPY_GUIDELINES.md, preview/
    └── reports/                               # PHASE_0_REPORT.md .. PHASE_8_REPORT.md (incl. 6A & 6B)
```

---

## 4. Verified Environment & Compatibility Snapshot

| Component | Status | Verified Details |
|---|---|---|
| **Host OS & Disk** | Available (Watch `C:` disk) | Windows 11 Home (`10.0.26300`), PowerShell `5.1`; `C:` `7.38 GB` free, `D:` `35.52 GB` free |
| **Node.js / pnpm / Prisma** | Verified | Node `v24.11.1`, pnpm `9.15.4`, Prisma `7.10.1` GA (`@prisma/adapter-pg`, `pg.Pool`) |
| **Supabase Staging (`DEC-018`)** | **LIVE VERIFIED (Phase 8)** | Project `zenqua-staging` (`lsoyzvlntetppmhchhyn`), PostgreSQL `17.12`, Supavisor Session Pooler `aws-0-ap-southeast-1.pooler.supabase.com:5432`, `GoTrue v2.199.0` (`ES256` JWKS), Data API disabled (`HTTP 503 PGRST002` + `GROUP_C3` `0` grants), Migrations `0001`–`0004` deployed & idempotent, `verify-staging.mjs --require-jwt` **`7/7 PASS`** |
| **Groq AI (`DEC-004`)** | **LIVE VERIFIED (Phase 6B & 8)** | Live `openai/gpt-oss-20b` (`TIRTA_CHAT` `201`, `fallbackUsed: false`, `1,233 ms`, `823` prompt + `163` completion tokens, persisted to Supabase Staging) |
| **Flutter / Android / iOS** | Verified locally (iOS via CI) | Flutter `3.47.2` / Dart `3.13.2`; `flutter analyze` `0`, `flutter test` `24/24` PASS, live Staging smoke `1/1` PASS; `macos-latest` iOS CI configured (`DEC-010`, awaiting GitHub remote) |
| **Docker Desktop** | Verified | Docker `29.4.1`, local `zenqua-postgres` (`postgres:16-alpine`, port `5433`) used strictly for isolated `zenqua_test` regression runs |

---

## 5. External Services & Provisioning Tracker (`DEC-011`, `DEC-018`, `DEC-020`, `DEC-021`)

| Service | Required From | Current Status | Notes |
|---|---|---|---|
| **Supabase Staging Project (`zenqua-staging`)** | Phase 8 | **PROVISIONED & LIVE VERIFIED** | `7/7 PASS` (`verify-staging.mjs --require-jwt`), Migrations `0001`–`0004`, UAS demo seed active (`DEC-021` Option A) |
| **Groq API (`openai/gpt-oss-20b`)** | Phase 6B–9 | **PROVISIONED & LIVE VERIFIED** | Verified live end-to-end with Supabase Staging (`fallbackUsed: false`) |
| **GitHub Remote Repository (`origin`)** | Phase 8 (CI + `DEC-010` iOS) | **Missing** | Needed to push repository & trigger GitHub Actions (`node-quality`, `flutter-android`, `macos-latest` `flutter-ios`) |
| **Cloud Staging Hosting (Render API + Vercel Web)** | Phase 8 (Public Cloud URLs) | **Blueprints Ready — Accounts Pending** | `apps/api/Dockerfile`, `infra/deployment/render.yaml`, and `infra/deployment/README.md` ready for instant cloud attach |
| **Supabase Production Project (`DEC-018`)** | Phase 9 | **Not Yet Provisioned** | Must remain 100% separate from Staging with zero demo seed rows (`DEC-021` Option A) |
| **Custom SMTP Provider (`DEC-020`)** | Phase 9 (Mandatory Production) | **Pending Domain/Account** | Staging runs cleanly with `SMTP_CONFIGURED=false` (`[DEMO MODE — Email Not Sent]`); Production mandates Resend/Brevo + SPF/DKIM |

---

## 6. Phase 8 Gate Checklist (`COMPLETE — PENDING USER APPROVAL`)

- [x] `DEC-021` explicitly approved by user (**Option A** — dedicated Staging for UAS demo, Production strictly clean) and recorded in [`docs/DECISIONS.md`](DECISIONS.md)
- [x] Real Supabase Staging PostgreSQL 17.12 findings discovered, fixed, and documented (`S-03`, `S-08`, `S-09`, `S-10`): [`infra/supabase/bootstrap-roles.sql`](../infra/supabase/bootstrap-roles.sql), `Migration 0002`, [`scripts/verify-staging.mjs`](../scripts/verify-staging.mjs), and [`infra/supabase/STAGING_RUNBOOK.md`](../infra/supabase/STAGING_RUNBOOK.md)
- [x] All 4 Prisma 7 migrations (`0001`–`0004`) deployed via `DIRECT_URL` (`zenqua_migrator`, port `5432`) to live Supabase Staging + second pass confirmed idempotency (`No pending migrations to apply`)
- [x] **`node scripts/verify-staging.mjs --require-jwt`** executed live against Supabase Staging + compiled NestJS API -> **`7 PASS, 0 FAIL, 0 SKIPPED`**
- [x] Production demo-seed refusal guard verified (`APP_ENV=production` -> `REFUSED`, `exit 1`) and Staging UAS demo data seeded cleanly (`APP_ENV=staging`)
- [x] Full live end-to-end Staging smoke suite passed against **Supabase Staging + live Groq (`openai/gpt-oss-20b`)**: health/readiness, ES256 `/me`, `5/5` live cross-household BOLA `403`, household/meters/14 readings/reset `422`, dashboard `p95 338.1 ms` WAN, anomaly alert (`750` vs `420 L/day`), CSV `14` rows, `[DEMO MODE]` invite create/revoke, live `TIRTA_CHAT` (`201`, `fallbackUsed: false`, `1,233 ms`, `986` tokens), structured Pino log correlation, Next.js Web build against `apps/web/.env.local` (`22/22` routes), and Flutter `ZenQuaApiService` live Staging smoke (`1/1 PASS`)
- [x] Groq `HTTP 400 json_validate_failed` bounded 1-retry recovery + explicit JSON property prompt + `httpStatus`/`errorCode` observability implemented and covered by unit test (`7/7` in `groq-gateway.service.test.ts`)
- [x] Release Candidate `0.8.0-rc1` container & operational artifacts delivered: [`apps/api/Dockerfile`](../apps/api/Dockerfile), [`.dockerignore`](../.dockerignore), [`infra/deployment/render.yaml`](../infra/deployment/render.yaml), [`infra/deployment/README.md`](../infra/deployment/README.md), [`docs/RUNBOOK.md`](RUNBOOK.md)
- [x] Full monorepo regression suite passed after all Phase 8 edits: `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm test` (`96/96`), `pnpm audit:deps` (`0`), `check-secrets.mjs` (`0/427`), `flutter analyze` (`0`), `flutter test` (`24/24`) — **`120/120` automated tests PASS**
- [x] Phase 8 Report persisted in [`docs/reports/PHASE_8_REPORT.md`](reports/PHASE_8_REPORT.md) with honest disclosure of remaining external cloud/GitHub items
- [ ] **Explicit user approval (`APPROVE PHASE 8`)** — *Phase 9 MUST NOT start until approved*
