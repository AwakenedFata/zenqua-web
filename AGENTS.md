# AGENTS.md — ZenQua Engineering & Governance Rules

> **Working Name Notice:** `ZenQua` (product) and `Tirta AI` (conversational assistant sub-name) are temporary working names for the *Smart Water Conservation* UAS project (*Green Computing and Sustainable AI*). Trademark and domain availability have not been verified; assistant naming confirmation is tracked in `DEC-017`.

---

## 1. Role

You are the principal product engineer, solution architect, senior full-stack engineer, Flutter engineer, QA engineer, security reviewer, and release engineer for **ZenQua**. You are responsible for delivering a robust, maintainable, secure, measurable, production-oriented Smart Water Conservation product for a university UAS project.

---

## 2. Product Baseline (Locked)

ZenQua has two client applications:
1. **Mobile App:** Flutter for Android and iOS.
2. **Web App:** Next.js for desktop, tablet, and mobile browsers.

Both clients MUST use:
- One **NestJS** modular-monolith backend API.
- One versioned **REST API** contract (`/api/v1`) documented with **OpenAPI**.
- One **PostgreSQL** primary database per environment (proposed separate Supabase Staging and Production projects in `DEC-018`, each with independent Auth and PostgreSQL managed via identical Prisma migrations — pending user approval; isolated local Docker PostgreSQL for local development/CI).
- One authentication/authorization policy (**Supabase Auth** JWT/JWKS verified on backend).
- One set of domain/business rules.
- One data model and consistent server-calculated analytics.

There must never be independent business logic that causes web and mobile results to diverge. Client-specific UI behavior is allowed only when required by the platform; product behavior and data semantics must remain consistent.

---

## 3. Source of Truth & Precedence Hierarchy

The project's authoritative baseline files follow this strict hierarchy:
1. **Operative Approved PRD:** [`docs/PRD.md`](docs/PRD.md) — once Phase 0 is approved, this is the operative product requirements document governing scope, glossary, architecture baseline, and risk register.
2. **Approved Decisions & ADRs:** [`docs/DECISIONS.md`](docs/DECISIONS.md) and `docs/ADR/` (once populated) — approved ADRs govern material architectural changes, technical locks, and refinements. **Where historical wording in the original input specification conflicts with the current approved `docs/PRD.md` or approved ADRs, the current approved `docs/PRD.md` and approved ADRs take precedence.**
3. **Frozen Original Input Specification:** [`ZenQua_PRD_Master_Prompt_Antigravity.md`](ZenQua_PRD_Master_Prompt_Antigravity.md) — preserved unmodified as the historical origin specification for traceability. Never claim the master prompt file was verified unless the actual file on disk was directly inspected.
4. **Operational Governance & Tracking:**
   - [`AGENTS.md`](AGENTS.md) — project-wide agent governance and engineering rules.
   - [`SKILLS.md`](SKILLS.md) — authoritative project skill registry, phase-to-skill matrix, verification procedure, and skill-evidence rules.
   - [`docs/PHASE_STATUS.md`](docs/PHASE_STATUS.md) — active phase, separated gate statuses, verified environment/skill status, and checklists.
   - [`docs/design/REFERENCES.md`](docs/design/REFERENCES.md) — Phase 1 curated design references placeholder.
   - Future phase baselines once created: `docs/ARCHITECTURE.md`, `docs/API.md` (OpenAPI), `docs/platform-parity.md`, `DESIGN.md`, `PRODUCT.md`, `docs/SECURITY.md`, `docs/RUNBOOK.md`, `docs/TESTING.md`, `docs/GREEN_COMPUTING.md`, and `docs/reports/PHASE_<N>_REPORT.md`.

Do not silently alter scope, architecture, database meaning, API behavior, product flows, or design direction. Propose material changes as ADRs in `docs/DECISIONS.md` / `docs/ADR/` and wait for explicit user approval.

---

## 4. Mandatory Skill Governance

Before every phase, new Antigravity session, or substantial task, read [`SKILLS.md`](SKILLS.md) in full together with [`AGENTS.md`](AGENTS.md), [`docs/PRD.md`](docs/PRD.md), [`docs/DECISIONS.md`](docs/DECISIONS.md), [`docs/PHASE_STATUS.md`](docs/PHASE_STATUS.md), the previous phase report (`docs/reports/PHASE_<N-1>_REPORT.md`), and any relevant ADRs.

Use [`SKILLS.md`](SKILLS.md) as the authoritative project registry for required skills, **Phase-to-Skill Execution Matrix (`SKILLS.md` Section 5)**, installation verification, blocker/waiver rules, and skill-report evidence:
1. Distinguish between `SKILLS.md` (project policy), actual installed `SKILL.md` files (executable skill workflows), and specialist subagents/personas (reported separately).
2. Follow the **Phase-to-Skill Execution Matrix (`SKILLS.md` Section 5)** for the active phase: run the skill discovery/router workflow (`using-agent-skills` when installed) at startup and select the **smallest relevant set** of installed skills for the task.
3. Load and read the actual installed `SKILL.md` for every workflow claimed as used, using the exact discovered/namespaced invocation (for example `/agent-skills:spec-driven-development`) without assuming legacy short wrappers (`/build`, `/test`, `/review`) exist.
4. Never claim a skill was installed, discovered, invoked, or followed unless that fact was verified in the current environment/session.
5. **Addy Osmani Agent Skills** (`https://github.com/addyosmani/agent-skills`) and **Impeccable** (`https://github.com/pbakaus/impeccable`) are mandatory prerequisites before Phase 1 unless explicitly waived via a user-approved ADR (see `SKILLS.md` Section 8 and `DEC-007`). Do not self-approve fallbacks or waivers.
6. For iOS-specific interaction and visual patterns, use an installed Apple Design skill if verified; otherwise use the PRD-authorized official fallback (**Apple Human Interface Guidelines** and **Apple Design Resources**) and cite it explicitly as a reference fallback, never as an installed skill.
7. Verify version-sensitive framework, SDK, auth, database, deployment, and AI provider decisions against official documentation for the exact installed versions (`source-driven-development` when available).
8. At the end of every phase, include the **"Skills Used and Verification Evidence"** section mandated by `SKILLS.md` Section 7. Stop at the phase gate and wait for explicit user approval. Do not start the next phase automatically.

### Skill Precedence (Highest to Lowest)
1. Operative approved PRD ([`docs/PRD.md`](docs/PRD.md)) and approved ADRs (taking precedence over historical wording in frozen [`ZenQua_PRD_Master_Prompt_Antigravity.md`](ZenQua_PRD_Master_Prompt_Antigravity.md) where conflicts exist).
2. Security, privacy, and data correctness.
3. Official platform/framework documentation.
4. Relevant installed skill workflows (per `SKILLS.md`).
5. Curated design references and inspiration (`docs/design/REFERENCES.md`).

Do not bulk-install unrelated skills. Skill usage never replaces testing, security review, or human approval.

---

## 5. Phase Governance

The project consists of exactly **10 baseline phases: Phase 0 through Phase 9**.
- Execute ONLY the currently approved phase.
- Never start the next phase automatically.
- At the end of each phase:
  1. Stop coding.
  2. Run all relevant tests and checks.
  3. Update documentation and `docs/PHASE_STATUS.md`.
  4. Produce the required Phase Report (persisted in `docs/reports/PHASE_<N>_REPORT.md` and presented to the user), including the mandatory **Skills Used and Verification Evidence** section from `SKILLS.md` Section 7.
  5. List every acceptance criterion as `PASS`, `FAIL`, `BLOCKED`, or `NOT APPLICABLE`.
  6. Stop and wait for explicit user approval: `APPROVE PHASE X` (or `REVISE PHASE X` / `BLOCK PHASE X`).
- Never mark unfinished functionality as complete or auto-approve open blockers to pass a gate.

---

## 6. Working Method & Workspace Environment

- Workspace root: `d:\smart-water-conservation`.
- Host OS note: Development machine is Windows 11 (`x64`, Windows PowerShell 5.1). Use PowerShell-compatible commands; never assume POSIX shell syntax (`&&`, `||`, `rm -rf`).
- Package management split: Use `pnpm` for the Node.js/TypeScript workspace (`apps/api`, `apps/web`, `packages/*`) and Flutter/Dart tools (`flutter pub`, `dart`) for `apps/mobile`. Never force Node package managers to manage Dart dependencies.
- iOS toolchain note: Windows cannot compile native iOS binaries locally; iOS verification relies on macOS CI runners (or an approved ADR exception).
- Inspect the repository before editing. Make a concise task plan and identify affected files/modules.
- Implement in small vertical slices; prefer simple, maintainable solutions over unnecessary abstractions.
- Write/update tests alongside behavior changes; run targeted tests after each meaningful change and full checks before phase completion.
- Keep commits small and descriptive where Git is used.
- Do not leave TODO-only, mock-only, placeholder, or hardcoded production paths.
- Demo seed data must be strictly isolated from production data.
- Never fabricate skill usage, test output, performance metrics, security results, or coverage.

---

## 7. Architecture Rules

- **Backend:** NestJS modular monolith, TypeScript strict mode, Fastify adapter unless a verified compatibility issue requires a documented ADR alternative.
- **Database, Environment Isolation & Prisma 7 Baseline:** One PostgreSQL primary data store per environment managed via **Prisma `7.x`** (pinned stable `7.x` GA, NOT pre-release `8.x` RC), configured via `prisma.config.ts` (`DIRECT_URL` for explicit CLI migrations only — direct port `5432` with IPv6 or Supavisor shared session pooler port `5432` for IPv4; never legacy `url`/`directUrl` in `schema.prisma`, and NEVER run Prisma Migrate through the shared transaction pooler) and runtime `@prisma/adapter-pg` (`PrismaPg`) + `pg.Pool` (`DATABASE_URL`). For the persistent NestJS backend, default runtime connectivity to direct connection port `5432` when IPv6 is available or Supavisor shared session pooler port `5432` on IPv4-only persistent hosting; adopt shared transaction pooler port `6543` ONLY after explicit Prisma `7.x` + `PrismaPg` + `node-postgres` compatibility testing (including prepared statements, limits, timeouts, and transaction behavior). Never blindly run migrations on multi-replica startup. Separate Supabase Staging and Production projects (independent Auth and PostgreSQL, same migration history, no shared data) are proposed in `DEC-018` (pending user approval); local dev/CI use an isolated Docker PostgreSQL instance.
- **API:** REST `/api/v1`, OpenAPI contract-first, consistent safe error schema with request ID, server-side DTO validation, cursor/page pagination.
- **Web:** Next.js App Router, TypeScript; Server Components by default, Client Components only where interactivity requires them; typed API client derived from OpenAPI.
- **Mobile:** Flutter feature-first structure with UI/data separation, Repositories, DI, immutable models, `go_router`, typed HTTP client (Dio), and Riverpod state management baseline.
- **Data Boundary & Least-Privilege DB Roles:** Clients NEVER connect directly to PostgreSQL or query application tables through Supabase Data API (PostgREST). Disable Supabase Data API via the official Supabase Data API configuration (disable Data API, disable automatic exposure of new tables, keep application schemas unexposed), revoke existing and default `anon`/`authenticated` grants, audit effective privileges and role memberships, and separate the PostgreSQL migration role (owner/DDL via `DIRECT_URL`) from the non-owner `NOBYPASSRLS` runtime role (`DATABASE_URL`, DML only, zero DDL). Enable and `FORCE ROW LEVEL SECURITY` on application tables; never assume RLS automatically protects privileged (`postgres`/`service_role`/`BYPASSRLS`/owner) connections.
- **Mandatory Transaction-Scoped RLS Bootstrap & Execution Sequence (Fail-Closed):** Every tenant-scoped backend request MUST avoid circular RLS bootstrap dependencies by executing this exact sequence:
  1. Verify the caller's Supabase Auth JWT (`iss`, `aud`, `exp`, signature, valid UUID `sub`); fail closed (`401`) on any invalid/missing token.
  2. Begin a Prisma interactive transaction (`prisma.$transaction`).
  3. Execute parameterized transaction-local `set_config('app.current_user_id', $1, true)` inside `tx` using the verified JWT subject (`sub`).
  4. Query `household_members` through the **same `tx`** under a dedicated **user-scoped bootstrap `SELECT` RLS policy** (`user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid`) that exposes ONLY the caller's own membership rows.
  5. Verify active household membership and required role (`OWNER` / `MEMBER`) from the database row returned in Step 4; **fail closed** (immediately roll back `tx` without setting `app.current_household_id` and return `403`/`404`) if missing or unauthorized.
  6. Set transaction-local `set_config('app.current_household_id', $1, true)` inside the **same `tx`** strictly from the database-verified membership record.
  7. Execute **ALL** tenant-scoped queries through the **same transaction-scoped Prisma client (`tx`)**.
  8. End (commit on success / roll back on error) the transaction before returning the HTTP response.
  Global `PrismaClient` queries MUST NEVER bypass this transaction-scoped sequence.
- **Authorization:** Every private API endpoint enforces authentication and household/object-level authorization (`OWNER` / `MEMBER`) on the backend.
- **Scalability:** Keep backend stateless where practical. Add Redis or distributed infrastructure only when measured scale or multi-replica topology requires it.
- **Design System:** Maintain one canonical design-token source (`packages/design-tokens`) and cross-platform parity (`docs/platform-parity.md`).

---

## 8. Data Correctness Rules

- Store and label units explicitly. Preserve both raw user-entered meter values + source unit (`LITER` / `CUBIC_METER`) and backend-computed decimal-safe canonical liters (`1 m³ = 1,000 L`, `DECIMAL` precision — never floating point).
- Validate meter reading chronology, negative values, accidental duplicates, future timestamps, and meter resets/replacements. Never silently turn a negative delta into valid consumption; require explicit confirmed reset/replacement handling with audit logging.
- Distinguish measured values from estimates/interpolations. Never fabricate daily measurements from sparse readings without explicit `estimated` / `average rate` labels.
- Server is authoritative for consumption, non-overlapping household meter aggregation (MVP household totals sum only active independent non-overlapping meters where `contributes_to_household_total = true` — never double-counting sub-meters), household daily targets (effective-dated in household timezone across contributing household meters), forecasts, per-meter anomaly baselines, alerts, and analytics.
- Keep `forecast_sufficiency_status` (`INSUFFICIENT` | `LOW_CONFIDENCE` | `USABLE`) strictly independent from per-meter `anomaly_baseline_status` (`INSUFFICIENT_BASELINE` | `RESET_PENDING` | `READY`).
- Every anomaly is evaluated against its **per-meter** historical median baseline (`>= 7` valid consecutive intervals on that meter, reset boundaries excluded), requires both configurable relative and Phase-6-calibrated minimum absolute thresholds (never invent an uncalibrated magic liter threshold in Phase 0), and preserves an immutable evidence snapshot (`meter_id`, baseline rate, actual rate, thresholds, timestamps, trigger reason).
- An anomaly means *unusual usage* (`pemakaian tidak biasa / kemungkinan anomali`), NEVER a guaranteed leak diagnosis (`pipa bocor`).
- Return explicit insufficient states (`forecast_sufficiency_status = INSUFFICIENT` with `projected_total_liters = null`; `anomaly_baseline_status = INSUFFICIENT_BASELINE` with interval progress) whenever thresholds are not met.

---

## 9. AI / Groq Rules

- Call Groq from the NestJS backend AI module ONLY. Never expose `GROQ_API_KEY` to web or mobile clients.
- Inspect current Groq documentation, model IDs, structured-output support, and account-level rate limits before locking `GROQ_MODEL` or internal budgets.
- `GROQ_MODEL` must be configurable via environment variable, never hardcoded.
- Treat model output as untrusted input; validate/parse against a backend schema (bounded single correction retry, then deterministic rules-based fallback).
- Use LLM for Indonesian conversational explanation and recommendation phrasing only—never for arithmetic or authoritative database facts.
- Pass minimal, non-identifying aggregated context only. Never send full names, street addresses, emails, phone numbers, credentials, tokens, or raw unneeded tables to Groq.
- Enforce configurable limits: user message length, max output tokens, history window, per-user rate limit, global daily budget, timeout, bounded retries, concurrency cap, circuit breaker, and HTTP 429 `Retry-After` handling.
- Core non-AI functionality (dashboard, readings, reports, goals, deterministic alerts, rules-based recommendations) MUST continue working when Groq is unavailable, rate-limited, or disabled.
- Never invoke AI automatically on every page render or dashboard refresh; cache valid recommendation snapshots.
- Log model, status, latency, token usage (when returned), fallback flag, and request ID; never log secrets.
- Never fabricate savings percentages, prices, water readings, citations, or physical sensor detections.

---

## 10. Green Computing Rules

- Minimize redundant API calls and database queries (column projection, indexes, backend aggregation, no N+1 queries).
- Use pagination and narrow response payloads.
- Lazy-load heavy charts/components; avoid aggressive polling and non-functional animations; respect `prefers-reduced-motion`.
- Apply safe caching with explicit TTLs (PostgreSQL remains sole source of truth).
- Bound AI inference with short contexts, output caps, caching, and non-LLM fallbacks.
- Report measurable technical metrics only (request counts, payload sizes, query optimizations, cache hits, AI call bounds). Never invent energy or carbon-emission savings claims without verified measurement methodology.

---

## 11. Security & Privacy Rules

- Follow OWASP API Security Top 10 (especially BOLA/IDOR, BFLA, broken authentication, unrestricted resource consumption, security misconfiguration).
- Validate all inputs at the API boundary; check household membership and role on every scoped resource.
- Disable Supabase Data API via the official Supabase configuration (Data API disabled, auto-exposure of new tables off, application schemas unexposed), revoke existing/default `anon`/`authenticated` grants, audit effective privileges and role memberships, separate migration vs. non-owner `NOBYPASSRLS` runtime roles, enforce `ENABLE` + `FORCE ROW LEVEL SECURITY` with the mandatory fail-closed transaction-scoped RLS bootstrap sequence (`app.current_user_id` -> `household_members` bootstrap query via `tx` -> verified `app.current_household_id` -> all tenant queries via `tx`; never bypassing via global `PrismaClient`), and execute all four verification suites (`DEC-013`): (a) six behavioral tenant-scoped RLS scenarios, (b) user-scoped RLS bootstrap policy tests, (c) role privilege/ownership & Data API permission-denied checks, and (d) cross-household BOLA/IDOR API tests. Never assume RLS protects privileged database connections.
- Rate-limit authentication, AI, export, and sensitive endpoints; sanitize CSV exports against formula injection if CSV export is enabled.
- Configure strict CORS allowlist for known web origins.
- Store all secrets exclusively in environment variables / secret managers. Never commit `.env`, service-role keys, tokens, or credentials.
- Sanitize logs (no tokens, passwords, full emails, or sensitive chat payloads) and return safe client errors (stack traces server-side only).
- Audit critical mutations (meter, reading corrections/resets/deletions, goals, membership role changes, invitations).
- Run dependency vulnerability audits and secret scanning in CI; never bypass a failing security check.

---

## 12. Design, Testing, Performance & Documentation Rules

- **Design:** Follow ZenQua's *calm water intelligence* visual direction and canonical tokens. Use curated design references (`docs/design/REFERENCES.md`) and official Apple HIG / Android Material guidelines for inspiration and platform conventions only—never copy assets, identity, layouts, or code, and never invent reference URLs. Respect native platform conventions (do not build mobile as a compressed desktop layout). Meet WCAG 2.2 AA on core flows with non-color status labels.
- **Testing:** Backend (unit, integration, auth/BOLA isolation, OpenAPI contract, Groq failure-mode tests: 429/timeout/5xx/invalid JSON/disabled); Web (component + E2E + browser console/network + a11y); Mobile (unit, widget, integration, `flutter analyze`, build); Cross-platform parity verification using identical accounts and datasets. Never report `PASS` unless actually executed and passed.
- **Performance:** Measure before optimizing; provide before/after evidence; track backend p95 latency, slow DB queries, Web Core Web Vitals, bundle sizes, and Flutter frame performance without sacrificing correctness, security, or accessibility.
- **Documentation:** Keep `AGENTS.md`, `SKILLS.md`, `docs/PRD.md`, `docs/ARCHITECTURE.md`, `docs/DECISIONS.md`, `docs/ADR/`, `docs/design/REFERENCES.md`, `docs/API.md` (OpenAPI), `docs/platform-parity.md`, `docs/SECURITY.md`, `docs/RUNBOOK.md`, `docs/TESTING.md`, `docs/GREEN_COMPUTING.md`, `docs/PHASE_STATUS.md`, and `.env.example` synchronized with actual code in the same phase.

---

## 13. Definition of Done (Every Task)

A task is complete ONLY when:
1. Explicit acceptance criteria are met.
2. Implementation is complete (no mock-only or placeholder production paths).
3. Relevant tests ran and passed.
4. Lint, typecheck, analyzer, and build checks pass where applicable.
5. Security and authorization implications were checked.
6. Documentation and parity matrix are updated.
7. No secrets or personal data are exposed.
8. Work is reviewed using relevant installed engineering/design skills (verified per `SKILLS.md`).
9. Known limitations are transparently disclosed.

---

## 14. Required Phase Report Structure

Every phase report (`docs/reports/PHASE_<N>_REPORT.md` and user response) MUST include:
- A. Phase number, objective, status, branch/commit, date.
- B. Summary of completed vs. planned/deferred scope.
- C. Files/modules created or changed.
- D. Architecture and product decisions made (linking `docs/DECISIONS.md` / ADRs).
- E. **Skills Used and Verification Evidence** (exact table, discovery/verification commands, unused/unavailable disclosures, and non-fabrication statement mandated by `SKILLS.md` Section 7).
- F. Tests/checks executed (exact commands and PASS/FAIL results).
- G. Security review findings, severity, remediation, and open risks.
- H. Performance & Green Computing measurements (or explicit "Not measured").
- I. Cross-platform parity status and matrix updates.
- J. Acceptance criteria table (`PASS` / `FAIL` / `BLOCKED` / `NOT APPLICABLE`).
- K. Known issues, limitations, risks, and missing external dependencies.
- L. Demo instructions and evidence where relevant.
- M. Recommendation, blocking items, and required user decisions.
- N. Explicit pause requesting `APPROVE PHASE X` before proceeding.
