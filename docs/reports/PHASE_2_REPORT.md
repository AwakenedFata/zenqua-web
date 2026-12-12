# ZenQua — Phase 2 Report (Engineering Foundation & Monorepo)

---

## A. Phase Metadata

- **Phase:** Phase 2 — Engineering Foundation & Monorepo
- **Objective:** Establish a consistent, reproducible, secure monorepo and local/CI engineering foundation across NestJS (`apps/api`), Next.js (`apps/web`), Flutter (`apps/mobile`), shared packages (`packages/*`), Docker PostgreSQL (`infra/docker`), environment configuration, structured logging, request-ID correlation, health endpoints, CI workflows, and initial ADRs.
- **Status:** **APPROVED BY USER (2026-12-08)** *(Phase 3 prerequisite decisions confirmed; Phase 3 NOT started — awaiting explicit `RUN PHASE 3`)*
- **Git Branch / Commit:** `main` (unborn — 0 local commits; no remote configured yet per `DEC-011`; real `.env` strictly gitignored via `.gitignore:2`)
- **Date:** 2026-12-08
- **Operative PRD:** [`docs/PRD.md`](../PRD.md)

---

## B. Summary of Completed vs. Planned / Deferred Scope

### Completed in Phase 2
1. **Root Security, Hygiene & Workspace Governance:** Created [`.gitignore`](../../.gitignore) (verified blocking `.env`), [`.npmrc`](../../.npmrc) (`ignore-scripts=true` supply-chain hardening), [`pnpm-workspace.yaml`](../../pnpm-workspace.yaml) (`DEC-006` Node/TS only), root [`package.json`](../../package.json), [`.editorconfig`](../../.editorconfig), [`.prettierrc.json`](../../.prettierrc.json), [`.prettierignore`](../../.prettierignore), root [`eslint.config.mjs`](../../eslint.config.mjs), [`.env.example`](../../.env.example) (placeholder-only four-environment contract), and [`scripts/check-secrets.mjs`](../../scripts/check-secrets.mjs).
2. **Shared Monorepo Packages (`packages/*`):**
   - [`packages/config`](../../packages/config/package.json): Shared strict TypeScript base configs (`tsconfig.base.json`, `tsconfig.node.json`, `tsconfig.nextjs.json`) and ESLint flat-config factory (`eslint-base.mjs`).
   - [`packages/design-tokens`](../../packages/design-tokens/package.json): Promoted Phase 1 Rev 2 canonical WCAG 2.2 AA tokens (`tokens.json`, `src/tokens.css`, `src/index.ts`, `src/index.test.ts`).
   - [`packages/api-contract`](../../packages/api-contract/package.json): OpenAPI 3.1 foundation spec (`openapi.yaml` for `/api/v1/health`, `/api/v1/health/ready`, canonical `ErrorResponse`, `x-request-id`) + TypeScript guards & unit tests.
3. **Local Infrastructure & Environment Matrix (`infra/*`):**
   - [`infra/docker/docker-compose.yml`](../../infra/docker/docker-compose.yml): Isolated `postgres:16-alpine` on dedicated host port **`5433`** (resolving live port-5432 collision with pre-existing host Windows PostgreSQL) + optional `mailpit` profile (`DEC-020`).
   - [`infra/docker/postgres/init/01-init-roles.sql`](../../infra/docker/postgres/init/01-init-roles.sql): Initializes `zenqua_local` and `zenqua_test`, owner role `zenqua_migrator`, least-privilege `zenqua_app_runtime` (`NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS`), and revoked `anon`/`authenticated` mirror roles (`DEC-013`, `DEC-018`).
   - [`infra/deployment/README.md`](../../infra/deployment/README.md): Complete `local` / `test` / `staging` / `production` configuration and migration-promotion matrix.
4. **Backend Foundation (`apps/api` — NestJS 12 ESM + Fastify 5 + Prisma 7.10.1 GA):**
   - Zod environment validation (`src/config/env.schema.ts`), Pino `10.4.0` secret-redacted JSON logging (`src/common/logging/logger.ts`), CRLF-safe `x-request-id` sanitization & echo (`src/common/logging/request-id.ts`), `@fastify/helmet` + strict `@fastify/cors` allowlist (`src/app.factory.ts`), global `SafeHttpExceptionFilter` preventing `5xx` stack/credential leaks (`src/common/filters/http-exception.filter.ts`), Prisma `7.10.1` standard [`prisma.config.ts`](../../apps/api/prisma.config.ts) (`DIRECT_URL`) + [`schema.prisma`](../../apps/api/prisma/schema.prisma) (zero legacy `url`/`directUrl`), `DatabaseService` (`pg.Pool` + `@prisma/adapter-pg` `PrismaPg`), and `/api/v1/health` + `/api/v1/health/ready` skeleton (`src/modules/health/`).
   - Built via TDD (RED -> GREEN) with 9 passing unit & real-PostgreSQL integration tests + verified compiled `dist/main.js` live smoke test.
5. **Web Client Foundation (`apps/web` — Next.js 16.5.1 App Router + React 19.3.1):**
   - Strict TypeScript, security headers in [`next.config.ts`](../../apps/web/next.config.ts), public env parser (`src/lib/env.ts`), typed `/api/v1/health` client (`src/lib/health.ts`), minimal Server Component foundation shell consuming `@zenqua/design-tokens/tokens.css` and `@zenqua/api-contract`, plus 5 passing Vitest tests and verified Turbopack production build.
6. **Mobile Client Foundation (`apps/mobile` — Flutter 3.47.2 / Dart 3.13.2):**
   - Native Flutter project (`com.zenqua`, `zenqua_mobile`) for Android & iOS managed strictly via Flutter/Dart tooling (`DEC-006`).
   - Feature-first layout (`lib/core/{config,theme,network,routing}`, `lib/features/health/{data,presentation}`) with `flutter_riverpod 3.5.0`, `go_router 18.2.0`, `dio 5.11.1` (`RequestIdInterceptor`), strict Dart analyzer (`strict-casts`, `strict-inference`, `strict-raw-types`), synced WCAG 2.2 AA tokens (`zenqua_tokens.dart`), 4 passing unit/widget tests, and verified Android debug APK build.
7. **CI/CD Baseline, Architecture & Initial ADRs:**
   - [`.github/workflows/ci.yml`](../../.github/workflows/ci.yml): Parallel `secret-hygiene`, `node-quality` (with PostgreSQL 16 service + `01-init-roles.sql` + Prisma validate + `pnpm audit`), `flutter-android`, and `flutter-ios` (`macos-latest` running `flutter build ios --no-codesign` per `DEC-010` Option A).
   - Formal ADRs [`ADR-001`](../ADR/ADR-001-monorepo-and-dual-toolchain.md) through [`ADR-004`](../ADR/ADR-004-environment-isolation-and-local-docker-postgres.md) (indexed in [`docs/DECISIONS.md`](../DECISIONS.md) Section 4), [`docs/ARCHITECTURE.md`](../ARCHITECTURE.md), [`docs/TESTING.md`](../TESTING.md), and [`README.md`](../../README.md).

### Intentionally Deferred to Later Phases (Strict Scope Discipline)
- Domain database schema, migrations, Supabase Auth JWT/JWKS guards, RLS bootstrap policies, and resource CRUD endpoints (`households`, `meters`, `readings`, `goals`, etc.) -> **Phase 3**.
- Full 18-screen Next.js UI & WebGL2 underwater shader integration -> **Phase 4**.
- Full 18-screen Flutter iOS/Android UI & `FragmentProgram` shader -> **Phase 5**.
- Water intelligence analytics, anomaly calibration, and Groq server-side AI gateway -> **Phase 6**.
- Remote GitHub Actions CI execution and macOS iOS runner execution -> awaiting GitHub remote provisioning (`DEC-011`).

---

## C. Files / Modules Created or Changed

- **Root configs & scripts:** [`.gitignore`](../../.gitignore), [`.npmrc`](../../.npmrc), [`pnpm-workspace.yaml`](../../pnpm-workspace.yaml), [`package.json`](../../package.json), [`pnpm-lock.yaml`](../../pnpm-lock.yaml), [`.editorconfig`](../../.editorconfig), [`.prettierrc.json`](../../.prettierrc.json), [`.prettierignore`](../../.prettierignore), [`eslint.config.mjs`](../../eslint.config.mjs), [`.env.example`](../../.env.example), [`README.md`](../../README.md), [`scripts/check-secrets.mjs`](../../scripts/check-secrets.mjs)
- **CI/CD:** [`.github/workflows/ci.yml`](../../.github/workflows/ci.yml)
- **Shared packages:** `packages/config/*` (5 files), `packages/design-tokens/*` (8 files), `packages/api-contract/*` (8 files)
- **Infrastructure:** [`infra/docker/docker-compose.yml`](../../infra/docker/docker-compose.yml), [`infra/docker/postgres/init/01-init-roles.sql`](../../infra/docker/postgres/init/01-init-roles.sql), [`infra/deployment/README.md`](../../infra/deployment/README.md)
- **Backend (`apps/api`):** `package.json`, `tsconfig.json`, `tsconfig.build.json`, `vitest.config.ts`, `prisma.config.ts`, `prisma/schema.prisma`, `src/main.ts`, `src/app.factory.ts`, `src/app.module.ts`, `src/config/env.schema.ts` (+ test), `src/common/logging/{logger,request-id}.ts`, `src/common/filters/http-exception.filter.ts` (+ test), `src/database/database.service.ts` (+ test), `src/modules/health/{health.controller,health.module,health.integration.test}.ts`
- **Web (`apps/web`):** `package.json`, `next.config.ts`, `tsconfig.json`, `eslint.config.mjs`, `vitest.config.ts`, `src/app/{layout.tsx,page.tsx,globals.css}`, `src/lib/{env.ts,env.test.ts,health.ts,health.test.ts}`
- **Mobile (`apps/mobile`):** Native Flutter Android/iOS project (`pubspec.yaml`, `pubspec.lock`, `analysis_options.yaml`, `android/`, `ios/`, `lib/main.dart`, `lib/app.dart`, `lib/core/{config/app_env.dart,theme/zenqua_tokens.dart,network/api_client.dart,routing/app_router.dart}`, `lib/features/health/{data/health_repository.dart,presentation/foundation_screen.dart}`, `test/{core/app_env_test.dart,widget_test.dart}`)
- **Documentation & ADRs:** [`docs/ARCHITECTURE.md`](../ARCHITECTURE.md), [`docs/TESTING.md`](../TESTING.md), [`docs/ADR/ADR-001-monorepo-and-dual-toolchain.md`](../ADR/ADR-001-monorepo-and-dual-toolchain.md), [`docs/ADR/ADR-002-backend-nestjs12-fastify-prisma7.md`](../ADR/ADR-002-backend-nestjs12-fastify-prisma7.md), [`docs/ADR/ADR-003-web-nextjs16-and-flutter-mobile-foundation.md`](../ADR/ADR-003-web-nextjs16-and-flutter-mobile-foundation.md), [`docs/ADR/ADR-004-environment-isolation-and-local-docker-postgres.md`](../ADR/ADR-004-environment-isolation-and-local-docker-postgres.md), [`docs/DECISIONS.md`](../DECISIONS.md), [`docs/PHASE_STATUS.md`](../PHASE_STATUS.md), and this report [`docs/reports/PHASE_2_REPORT.md`](PHASE_2_REPORT.md)

---

## D. Architecture & Technical Decisions Made

All Phase 2 stack locks follow approved Phase 0/1 decisions (`DEC-002`, `DEC-006`, `DEC-010`, `DEC-013`, `DEC-015`, `DEC-018`, `DEC-020`, `DEC-024`) and are formally recorded in `docs/ADR/`:
- [`ADR-001`](../ADR/ADR-001-monorepo-and-dual-toolchain.md): Monorepo layout & strict `pnpm` vs. Flutter/Dart split (`DEC-006`).
- [`ADR-002`](../ADR/ADR-002-backend-nestjs12-fastify-prisma7.md): NestJS `12.6.3` ESM + Fastify `5.12.8` + Prisma `7.10.1` GA (avoiding `8.0.0-rc.41`) + TypeScript `5.9.3` (avoiding TS `7.0.2` peer conflict with `typescript-eslint`, `eslint-config-next`, and `@nestjs/swagger`).
- [`ADR-003`](../ADR/ADR-003-web-nextjs16-and-flutter-mobile-foundation.md): Next.js `16.5.1` App Router + React `19.3.1` + ESLint `9.39.5` (clean peer alignment with `eslint-config-next@16.5.1`) + Flutter `3.47.2` (`flutter_riverpod 3.5.0`, `go_router 18.2.0`, `dio 5.11.1`) + `macos-latest` iOS CI (`DEC-010`).
- [`ADR-004`](../ADR/ADR-004-environment-isolation-and-local-docker-postgres.md): Four-environment isolation (`local`/`test`/`staging`/`production`), dedicated Docker Postgres port `5433` (eliminating host port-5432 collision), and `zenqua_migrator` vs. `NOBYPASSRLS` `zenqua_app_runtime` initialization.
- **Zero Self-Approvals:** All open `PROPOSED` decisions in [`docs/DECISIONS.md`](../DECISIONS.md) (`DEC-009`, `DEC-012`, `DEC-013`, `DEC-014`, `DEC-016`, `DEC-019`, `DEC-020`, `DEC-021`, `DEC-022`, `DEC-023`) remain strictly `PROPOSED` awaiting explicit user approval.

---

## E. Skills Used and Verification Evidence (`SKILLS.md` Section 7)

### Discovery & Verification Evidence
- All Addy Osmani Agent Skills (`v0.6.19`, commit `57d90c8`, at `C:\Users\stron\.gemini\config\plugins\agent-skills\`) were previously verified via `agy.exe plugin list` (`DEC-007` resolved) and each Phase 2 `SKILL.md` was read in full directly from disk before executing its workflow.

| Skill / Tool | Status | Actual file/path or invocation | Workflow steps followed | Evidence / output | Limitation |
|---|---|---|---|---|---|
| `using-agent-skills` | **USED** | `C:\Users\stron\.gemini\config\plugins\agent-skills\skills\using-agent-skills\SKILL.md` (`v0.6.19`) | Routed Phase 2 strictly to the smallest relevant set from `SKILLS.md` Section 5 | Selected 9 core engineering workflows; excluded Impeccable visual critique & browser DevTools (no product UI built) | None |
| `planning-and-task-breakdown` | **USED** | `C:\Users\stron\.gemini\config\plugins\agent-skills\skills\planning-and-task-breakdown\SKILL.md` (`v0.6.19`) | Decomposed Phase 2 into 7 ordered, verifiable slices before editing files | Executed slices 1–7 sequentially with verification gates at every slice | None |
| `source-driven-development` | **USED** | `C:\Users\stron\.gemini\config\plugins\agent-skills\skills\source-driven-development\SKILL.md` (`v0.6.19`) | Verified live npm versions, peerDependencies, and Node engines before installing (`npm view`, web docs search for NestJS 12 ESM / TS 7 / Prisma 7.10.1 / Next.js 16.5) | Caught and avoided 3 breaking traps before install: `prisma@8.0.0-rc.41`, `typescript@7.0.2` peer conflict, and ESLint 10 peer warnings in `eslint-config-next@16.5.1`; captured in `ADR-002`/`ADR-003` | Official registry + docs lookups |
| `incremental-implementation` | **USED** | `C:\Users\stron\.gemini\config\plugins\agent-skills\skills\incremental-implementation\SKILL.md` (`v0.6.19`, read in full 249 lines) | Implemented & verified slice-by-slice (root/packages -> Docker Postgres -> API -> Web -> Mobile -> CI/ADRs), keeping build green at every boundary | Caught missing `@types/node`, `fastify` direct type import, and port `5432` host Postgres collision immediately inside their own slices | Left Git uncommitted on unborn `main` so user can review before first commit |
| `test-driven-development` | **USED** | `C:\Users\stron\.gemini\config\plugins\agent-skills\skills\test-driven-development\SKILL.md` (`v0.6.19`, read in full 400 lines) | Wrote failing `apps/api` unit/integration tests FIRST, ran Vitest to observe genuine **RED** (`3 failed suites`), then implemented modules to reach **GREEN** (`9/9` pass including real Postgres) | Total `22/22` tests passing across `packages/*` (4), `apps/api` (9), `apps/web` (5), `apps/mobile` (4) | E2E & RLS integration suites belong to Phases 3–7 |
| `security-and-hardening` | **USED** | `C:\Users\stron\.gemini\config\plugins\agent-skills\skills\security-and-hardening\SKILL.md` (`v0.6.19`, read in full 216 lines) | Enforced `.gitignore` first, `.npmrc` `ignore-scripts=true`, `@fastify/helmet`, strict CORS allowlist, `x-request-id` CRLF sanitization, redacted Pino logs, safe 5xx error filter, `scripts/check-secrets.mjs`, and `pnpm audit --audit-level=high` | Caught `GHSA-7589-6fvf-x4pw` (`effect@3.20.0` ReDoS), tested remediation (`>=3.22.1` broke Prisma -> narrowed to `^3.22.1`), verified `0` vulnerabilities & `prisma validate` PASS | No real auth endpoints yet (Phase 3) |
| `ci-cd-and-automation` | **USED** | `C:\Users\stron\.gemini\config\plugins\agent-skills\skills\ci-cd-and-automation\SKILL.md` (`v0.6.19`, read in full 395 lines) | Built parallel GitHub Actions pipeline with frozen lockfile, Postgres 16 service container, secret hygiene, lint, typecheck, tests, audit, Android build, and macOS iOS `--no-codesign` (`DEC-010`) | Created [`.github/workflows/ci.yml`](../../.github/workflows/ci.yml) | Not yet executed on remote GitHub runner because `origin` remote is unprovisioned (`DEC-011`) |
| `git-workflow-and-versioning` | **USED** | `C:\Users\stron\.gemini\config\plugins\agent-skills\skills\git-workflow-and-versioning\SKILL.md` (`v0.6.19`, read in full 360 lines) | Created comprehensive `.gitignore` first, verified `.env` excluded (`git check-ignore -v .env`), kept generated artifacts (`dist/`, `.next/`, `apps/mobile/build/`) ignored | Clean working tree with `.env` strictly untracked & ignored | No unsolicited local commits created on unborn `main` |
| `documentation-and-adrs` & `code-review-and-quality` | **USED** | `C:\Users\stron\.gemini\config\plugins\agent-skills\skills\{documentation-and-adrs,code-review-and-quality}\SKILL.md` (`v0.6.19`) | Authored `ADR-001`..`ADR-004`, `ARCHITECTURE.md`, `TESTING.md`, `README.md`, `infra/deployment/README.md`; audited `218` relative markdown links (`0` broken) and reviewed code/configs | All gates green, `0` broken links, `0` lint/type/analyzer issues | No PR diff yet (no remote) |
| **Impeccable** | **NOT RELEVANT** | `d:\smart-water-conservation\.agent\skills\impeccable\SKILL.md` (`v4.13.2`) | Per `SKILLS.md` Section 5 ("Only use Impeccable if an actual UI surface is being built"), skipped because Phase 2 built only engineering foundation shells | N/A | Resumes in Phases 4 & 5 |
| **Apple HIG / Chrome DevTools Plugin** | **NOT RELEVANT** | Official HIG / `chrome-devtools-plugin` (`v1.10.1`) | No interactive product UI flows implemented in Phase 2 | N/A | Resumes in Phases 4, 5 & 7 |

- **Specialist Subagents / Personas:** None invoked during Phase 2 (all implementation, debugging, and verification executed directly).
- **Non-fabrication statement:** No skill usage, test output, audit result, build status, or environment metric in this report was fabricated.

---

## F. Tests and Checks Executed

| Check | Exact Command | Result | Evidence |
|---|---|---|---|
| **`.env` Gitignore Proof** | `git check-ignore -v .env` | **PASS** | `.gitignore:2:.env .env` |
| **Secret Hygiene Scan** | `node scripts/check-secrets.mjs` | **PASS** | `233` workspace files scanned, `0` findings (`SECRETS_EXIT=0`) |
| **Docker Postgres & Role Catalog** | `docker compose -f infra/docker/docker-compose.yml up -d` + `psql` catalog query | **PASS** | `zenqua-postgres` healthy on `5433:5432`; `zenqua_app_runtime` `rolsuper=f, rolbypassrls=f, rolcreatedb=f`; `zenqua_migrator` owns `zenqua_local` & `zenqua_test` |
| **Formatting** | `pnpm format:check` | **PASS** | `All matched files use Prettier code style!` (`FORMAT_EXIT=0`) |
| **ESLint (Node/TS)** | `pnpm lint` | **PASS** | `0` errors, `0` warnings across all 5 workspace projects (`LINT_EXIT=0`) |
| **TypeScript Strict Check** | `pnpm typecheck` | **PASS** | `tsc --noEmit` + `next typegen && tsc --noEmit` across all 5 projects (`TYPECHECK_EXIT=0`) |
| **Production Builds (Node/TS)** | `pnpm build` | **PASS** | `@zenqua/config`, `@zenqua/api-contract`, `@zenqua/design-tokens`, `@zenqua/api`, `@zenqua/web` (Next.js 16.5.1 Turbopack) (`BUILD_EXIT=0`) |
| **Prisma 7.10.1 Validate** | `DIRECT_URL=... pnpm --filter @zenqua/api prisma:validate` | **PASS** | `Loaded Prisma config from prisma.config.ts. The schema at prisma\schema.prisma is valid` (`PRISMA_EXIT=0`) |
| **Node Unit & DB Readiness Tests** | `pnpm test` | **PASS (`18/18`)** | `@zenqua/api-contract` (2/2), `@zenqua/design-tokens` (2/2), `@zenqua/web` (5/5), `@zenqua/api` (9/9 incl. real Postgres `zenqua_app_runtime` readiness check) (`TEST_EXIT=0`) |
| **Live Compiled API Smoke Test** | `node scratch/smoke_dist_api.mjs` (boots `apps/api/dist/main.js` on `127.0.0.1:4019`) | **PASS** | `GET /api/v1/health` -> `200` (`x-request-id`, `nosniff`); `GET /api/v1/health/ready` -> `200` (`checks.database = "up"`) (`SMOKE_EXIT=0`) |
| **Dependency Security Audit** | `pnpm audit:deps` (`pnpm audit --audit-level=high`) | **PASS** | `No known vulnerabilities found` (`AUDIT_EXIT=0`) after remediating transitive `effect` (`^3.22.1`) |
| **Flutter Static Analysis** | `flutter analyze` (in `apps/mobile`) | **PASS** | `No issues found!` (`17.2s`) |
| **Flutter Unit & Widget Tests** | `flutter test` (in `apps/mobile`) | **PASS (`4/4`)** | `app_env_test.dart` (3) + `widget_test.dart` (1) passed |
| **Flutter Android Build** | `flutter build apk --debug` (in `apps/mobile`) | **PASS** | `Built build\app\outputs\flutter-apk\app-debug.apk` (`FLUTTER_VERIFY_EXIT=0`) |
| **Flutter iOS Build (`DEC-010`)** | `.github/workflows/ci.yml` (`flutter-ios` on `macos-latest`) | **CONFIGURED / NOT RUN LOCALLY** | Windows 11 cannot run Xcode; workflow ready to run once GitHub remote (`DEC-011`) is linked |
| **Markdown Relative Link Audit** | `node scratch/phase2_links.mjs` | **PASS** | `21` MD files audited, `218` relative links checked, `0` broken (`LINKS_EXIT=0`) |

---

## G. Security Review Findings & Remediation

| Finding | Severity | Status | Details & Remediation |
|---|---|---|---|
| **Transitive `effect@3.20.0` ReDoS (`GHSA-7589-6fvf-x4pw`)** via `@prisma/config@7.10.1` | High | **REMEDIATED** | Caught by `pnpm audit --audit-level=high`. Initial `>=3.22.1` override pulled `effect@4.x` and broke `prisma validate` (`Either.right`); narrowed override to `"effect": "^3.22.1"` in root `package.json`. Re-verified `pnpm audit:deps` (`0` vulnerabilities) AND `prisma validate` (`EXIT=0`). |
| **Pre-existing local `.env` in workspace root** | High (Operational Risk) | **MITIGATED** | Never inspected or printed. Created `.gitignore` as the very first file of Phase 2, verified via `git check-ignore -v .env`, and guarded in CI via `scripts/check-secrets.mjs`. |
| **Supply-chain lifecycle script execution** | Medium | **MITIGATED** | Enforced `ignore-scripts=true` in `.npmrc` across local & CI installs (`pnpm install --frozen-lockfile`). |
| **HTTP headers, CORS, Request-ID injection, & `5xx` error leakage** | Medium | **MITIGATED** | Added `@fastify/helmet`, strict `WEB_ORIGIN` allowlist (forbidding `*` in staging/prod), `sanitizeRequestId` regex blocking CRLF injection, Pino secret redaction, and `SafeHttpExceptionFilter` redacting `5xx` internals (unit-tested). |
| **PostgreSQL least-privilege separation (`DEC-013`)** | High | **FOUNDATION VERIFIED** | Docker init creates non-superuser, `NOBYPASSRLS` `zenqua_app_runtime` separate from `zenqua_migrator` and revokes `PUBLIC`/`anon`/`authenticated` defaults; verified via live `pg_roles` query inside integration test. Table-level `FORCE ROW LEVEL SECURITY` and Groups A–D suites execute in Phase 3. |

---

## H. Performance & Green Computing Measurements

- **Measured in Phase 2:**
  - `apps/web` Next.js 16.5.1 Turbopack production build compiled in **`0.86s`–`2.6s`** with `0` external webfont CDN downloads (`@zenqua/design-tokens/tokens.css` uses OS system UI fonts).
  - `apps/api` Vitest + Fastify `app.inject()` full suite (9 tests including live PostgreSQL) completes in **`2.87s`**.
  - Local Docker PostgreSQL runs lean `postgres:16-alpine`; Mailpit stays opt-in (`--profile mail`) so idle RAM/CPU stays minimal.
- **Not measured yet:** API p95 latency under load, Core Web Vitals (LCP/CLS/INP), Flutter frame timings, and AI token budgets (scheduled for Phases 4, 5, 6, and 7).

---

## I. Cross-Platform Parity Status

- [`docs/platform-parity.md`](../platform-parity.md) remains at `NOT STARTED` for feature flows (18 screens & `M-01`–`M-10`), as Phase 2 built foundation skeletons only.
- **Foundation parity achieved:** Both `apps/web` and `apps/mobile` now share identical environment modes (`local` | `test` | `staging` | `production`), identical `/api/v1/health` contract expectations, `x-request-id` propagation, and synchronized WCAG 2.2 AA tokens (`v1.2.0-phase1-rev2`).

---

## J. Acceptance Criteria Table

| # | Phase 2 Acceptance Criterion | Status | Evidence |
|---|---|---|---|
| **AC-2.1** | Clean monorepo structure created (`apps/api`, `apps/web`, `apps/mobile`, `packages/*`, `infra/*`) honoring `DEC-006` toolchain split | **PASS** | `pnpm-workspace.yaml` manages Node/TS only; `apps/mobile` uses `flutter pub` / `pubspec.lock` |
| **AC-2.2** | NestJS 12 + Fastify 5 + Prisma 7.10.1 (`prisma.config.ts`), Next.js 16.5, Flutter 3.47.2, strict TS/Dart analyzer, lint, format, test runners configured | **PASS** | `FORMAT_EXIT=0`, `LINT_EXIT=0`, `TYPECHECK_EXIT=0`, `PRISMA_EXIT=0`, `flutter analyze` `0` issues |
| **AC-2.3** | Local Docker Compose PostgreSQL running with least-privilege role separation (`DEC-013`, `DEC-018`) | **PASS** | `zenqua-postgres` healthy on `localhost:5433`; `zenqua_app_runtime` verified `rolsuper=false, rolbypassrls=false` |
| **AC-2.4** | `.env.example` created without secrets & `.env` strictly gitignored | **PASS** | `.env.example` placeholder-only; `git check-ignore -v .env` PASS; `check-secrets.mjs` `0` findings across `233` files |
| **AC-2.5** | Environment matrix (`local`, `test`, `staging`, `production`) documented and validated | **PASS** | `infra/deployment/README.md`, `env.schema.ts`, `apps/web/src/lib/env.ts`, `apps/mobile/lib/core/config/app_env.dart` |
| **AC-2.6** | Structured JSON logging, `x-request-id` correlation, safe error filter, and `/api/v1/health` + `/api/v1/health/ready` skeleton verified | **PASS** | `9/9` API tests + live compiled `dist/main.js` smoke test returning `200` on `/health` & `/health/ready` |
| **AC-2.7** | Initial ADRs, `docs/ARCHITECTURE.md`, `docs/TESTING.md`, and clean-clone `README.md` created | **PASS** | `ADR-001`..`ADR-004` indexed in `DECISIONS.md`; `218` markdown links checked (`0` broken) |
| **AC-2.8** | CI baseline workflow (`.github/workflows/ci.yml`) created covering lint, typecheck, tests, builds, audit, Android, and macOS iOS `--no-codesign` (`DEC-010`) | **PASS (Local Gates Verified; Remote Run Pending `DEC-011`)** | Every CI step verified locally on Windows except `macos-latest` iOS build & remote trigger (awaiting GitHub remote `DEC-011`) |

---

## K. Known Issues, Limitations, Risks & Missing External Dependencies

1. **Remote GitHub Repository (`DEC-011`):** No `origin` remote is configured yet, so `.github/workflows/ci.yml` (including the `macos-latest` `flutter build ios --no-codesign` job per `DEC-010`) has been verified step-by-step locally on Windows where possible, but has not yet executed on GitHub Actions runners.
2. **ESLint 9 Deprecation Notice:** `pnpm install` logs a deprecation warning on `eslint@9.39.5`, which is intentionally pinned (`ADR-003`) until `eslint-config-next` transitive plugins (`eslint-plugin-react`, `eslint-plugin-jsx-a11y`, `eslint-plugin-import`) declare ESLint 10 peer compatibility.
3. **Host Windows PostgreSQL on Port 5432:** Local Windows host runs a separate PostgreSQL service on `5432`; resolved permanently by binding ZenQua Docker PostgreSQL to dedicated port `5433` (`ADR-004`).
4. **External Credentials Required for Phase 3 (`DEC-011`, `DEC-018`, `DEC-020`):** Supabase Staging project credentials (for Auth JWKS verification, staging migrations, and Data API disablement) and Custom SMTP decision (`DEC-020`) are needed during Phase 3.

---

## L. Local Verification / Demo Instructions

```powershell
# 1. Start isolated local PostgreSQL (port 5433)
pnpm db:up

# 2. Verify full Node workspace (format, lint, build, typecheck, 18 tests, audit)
pnpm format:check; pnpm lint; pnpm build; pnpm typecheck; pnpm test; pnpm audit:deps

# 3. Verify Flutter mobile workspace (analyze, 4 tests, Android debug APK)
Push-Location apps/mobile; flutter analyze; flutter test; flutter build apk --debug; Pop-Location

# 4. Run API & check live health endpoint
pnpm dev:api
# In another terminal: Invoke-RestMethod http://localhost:4000/api/v1/health/ready
```

---

## M. Recommendation, Blocking Items & Required User Decisions Before Phase 3

- **Recommendation:** **Approve Phase 2 (`APPROVE PHASE 2`)** — the monorepo, dual toolchain, Docker PostgreSQL role separation, Prisma 7.10.1 baseline, NestJS/Fastify API skeleton, Next.js Web shell, Flutter Mobile foundation, CI workflow, security audit (`0` vulnerabilities), and initial ADRs are complete and verified.
- **Decisions Needed Before Locking Phase 3 Schema & Auth (currently `PROPOSED` in [`docs/DECISIONS.md`](../DECISIONS.md)):**
  1. **`DEC-009`** — Canonical volume storage (`raw_value` + `canonical_liters DECIMAL(14,3)`) & explicit meter reset confirmation.
  2. **`DEC-013` & `DEC-019`** — Supabase Data API disablement, role separation, 8-step fail-closed transaction-scoped RLS bootstrap, and non-bootstrap paths (`create_household_with_owner`, `accept_household_invitation`, co-member profiles, Groups A–D tests).
  3. **`DEC-016`** — Non-overlapping meter aggregation rule (`contributes_to_household_total`, sub-meters excluded from household totals).
  4. **`DEC-014`** — Independent `forecast_sufficiency_status` & `anomaly_baseline_status` + household-level daily target semantics.
  5. **`DEC-012`** — Conditional invitation `[DEMO MODE — Email Not Sent]` & security-gated CSV export scope.
  6. **`DEC-020`** — Supabase Auth transactional email strategy for Staging (`Option A` Custom SMTP vs. `Option B` early-staging fallback).
  7. *(Optional now, required before Phase 4/5/6)* **`DEC-022`** (light-only MVP token-ready for dark mode) and **`DEC-023`** (`Efisiensi & AI` panel placement).

---

## N. Final Gate Approval Status

- **Gate Decision:** **`APPROVED BY USER (2026-12-08)`** via **`APPROVE PHASE 2, CONFIRM PROPOSED PHASE 3`**.
- **Phase 3 Technical Decisions Approved:** **`DEC-009`, `DEC-012`, `DEC-013`, `DEC-014`, `DEC-016`, `DEC-019`, and `DEC-020`** are now recorded as **`APPROVED`** in [`docs/DECISIONS.md`](../DECISIONS.md). Future-phase proposals (`DEC-021`, `DEC-022`, `DEC-023`) remain `PROPOSED`.
- **Next Step:** Phase 3 (`Backend, Database, Authentication & API Contract`) has **NOT** started automatically per [`AGENTS.md`](../../AGENTS.md) Section 5 and awaits explicit **`RUN PHASE 3`**.

---

## O. Addendum — Subsequent Decision Approvals (2026-12-09)

*(Brief historical status addendum appended during Phase 3 Revision 1 without altering the Phase 2 record above. Authoritative status lives in [`docs/DECISIONS.md`](../DECISIONS.md).)*

- **Approved at Phase 2 Gate (2026-12-08):** `DEC-009`, `DEC-012`, `DEC-013`, `DEC-014`, `DEC-016`, `DEC-019`, `DEC-020` -> **`APPROVED`** (superseded the `"PROPOSED"` snapshot noted in Section D/M above).
- **Approved / Amended at Phase 3 Revision 1 Gate (2026-12-09):** `DEC-022` (**APPROVED Option A** — light-only MVP, dark-mode token-ready), `DEC-023` (**APPROVED Option A** — `"Efisiensi & AI"` panel on Screen 18), `DEC-024` (**AMENDED** — shader budget `<= 8 KB` gzipped, toggle `"Hemat Baterai"`), and `DEC-025` (**APPROVED Option A** — Phase 6 split into Phase 6A before Phase 4 and Phase 6B after Phase 5).
- **Still Pending:** Only `DEC-021` (`PROPOSED`, with seed strictly restricted to `APP_ENV=local|staging`) and `DEC-011` (`OPEN`, external service provisioning).
