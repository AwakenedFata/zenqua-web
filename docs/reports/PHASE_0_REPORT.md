# ZenQua — Phase 0 Report (Revision 4)

## 1. Status (Section A — Separated Phase 0 & Phase 1 Gate States)
- **Phase:** Phase 0 — Product Definition & Repository Reconnaissance (Revision 4)
- **Objective:** Eliminate the RLS bootstrap circular dependency, evaluate and propose separate Supabase Staging and Production projects (`DEC-018`), refine persistent NestJS runtime DB connection defaults, clarify `DEC-008` as non-blocking, formalize the source-of-truth hierarchy, and cleanly separate the 6 behavioral RLS scenarios from bootstrap, role-privilege/Data API, and BOLA verification suites — strictly documentation only, without starting Phase 1 or self-approving decisions.
- **Separated Gate Status:**
  - **Phase 0 Deliverables Completion:** **`COMPLETE`**
  - **Phase 0 User Acceptance:** **`PENDING USER REVIEW`** *(awaiting explicit `APPROVE PHASE 0`, `REVISE PHASE 0`, or `BLOCK PHASE 0`)*
  - **Phase 1 Entry Prerequisites:** **`BLOCKED`** *(sole actual Phase 1 entry blocker is **`DEC-007`**: Addy Osmani Agent Skills and Impeccable remain `NOT INSTALLED` and not formally waived via user ADR; `DEC-008` is explicitly non-blocking for Phase 0 acceptance and global Phase 1 entry)*
- **Branch / Commit:** `main` (unborn branch — `0` commits; no remote configured; files left uncommitted for user inspection)
- **Date:** 2026-12-08 (Initial Phase 0 + Revisions 1–4)

---

## 2. Scope Summary (Section B)
- **Completed Scope (Phase 0 + Revisions 1–4):**
  1. Read all 7 baseline documents (`AGENTS.md`, `SKILLS.md`, `docs/PRD.md`, `docs/DECISIONS.md`, `docs/PHASE_STATUS.md`, `docs/design/REFERENCES.md`, `docs/reports/PHASE_0_REPORT.md`), directly inspected [`ZenQua_PRD_Master_Prompt_Antigravity.md`](../../ZenQua_PRD_Master_Prompt_Antigravity.md) on disk (`68,576` B, `1,418` lines), and re-verified actual installed skills on the workstation.
  2. Resolved all 6 Revision 4 tasks across `AGENTS.md`, `docs/PRD.md`, `docs/DECISIONS.md`, `docs/PHASE_STATUS.md`, and `docs/reports/PHASE_0_REPORT.md`:
     - **Task 1:** Replaced circular RLS pre-check with the fail-closed 8-step transaction-scoped RLS bootstrap sequence (`JWT verify -> Prisma interactive tx -> set_config('app.current_user_id', ..., true) -> household_members bootstrap query via same tx -> verify membership/role or rollback -> set_config('app.current_household_id', ..., true) -> all tenant queries via same tx -> commit/rollback`) plus dedicated user-scoped bootstrap RLS policy & tests.
     - **Task 2:** Reviewed sharing one Supabase database across staging and production and created **`DEC-018` (`PROPOSED`, pending user approval)** recommending separate Supabase Staging and Production projects (independent Auth & PostgreSQL, identical Prisma migration history, zero shared data, local Docker PostgreSQL for dev/CI, documented free-tier vs. paid cost/operational trade-offs).
     - **Task 3:** Refined persistent NestJS runtime DB connection defaults: direct port `5432` (IPv6) or Supavisor shared session pooler port `5432` (IPv4-only persistent hosting); shared transaction pooler port `6543` only after exact Prisma `7.x` + `PrismaPg` + `node-postgres` compatibility testing (including prepared statements); never transaction pooler for migrations.
     - **Task 4:** Kept `DEC-008` (Apple HIG fallback) scheduled for confirmation before final iOS UX specification while explicitly marking it **non-blocking** for Phase 0 acceptance and global Phase 1 entry; kept `DEC-007` as the sole actual Phase 1 entry blocker.
     - **Task 5:** Formalized source-of-truth hierarchy (`docs/PRD.md` = operative PRD upon approval; approved ADRs govern changes and take precedence over frozen `ZenQua_PRD_Master_Prompt_Antigravity.md` on conflict; never claim master prompt verification without direct on-disk inspection).
     - **Task 6:** Separated the 4 verification groups consistently across all baseline docs (Group A: 6 behavioral tenant-scoped RLS scenarios; Group B: user-scoped bootstrap policy tests; Group C: role privilege/ownership & Supabase Data API permission checks; Group D: cross-household BOLA/IDOR API tests).
- **Excluded / Deferred Scope & Reason:**
  - Application source code, UI, backend, database migrations, `.env.example`, and Phase 1 deliverables (`DESIGN.md`, `PRODUCT.md`, `docs/platform-parity.md`) — strictly prohibited in Phase 0.
  - Execution of uninstalled Addy Osmani skills (`using-agent-skills`, `spec-driven-development`, `planning-and-task-breakdown`, `documentation-and-adrs`, `source-driven-development`) — **BLOCKED** by `DEC-007`.

---

## 3. Environment & Toolchain Compatibility Assessment (Preserved & Verified)

### 3.1 Host & Hardware
- **OS:** Microsoft Windows 11 Home Single Language (`10.0.26300`, 26H2), Windows PowerShell `5.1.26100.9818`
- **CPU / RAM:** AMD Ryzen 7 5800HS (`8C/16T`), `15.41 GB` RAM
- **Disk Space:** `D:` `39.35 GB` free (`204.79 GB` used); **`C:` only `11.51 GB` free** (`219.64 GB` used) — high storage pressure risk once Docker VHDX, Android Emulator, Gradle, pnpm store, and Flutter pub caches expand.

### 3.2 Local Toolchains & Verified Upstream Target Versions
| Toolchain / Target | Status | Verified Version / Path | Assessment |
|---|---|---|---|
| **Node.js / npm / pnpm / corepack** | Installed | Node `v24.11.1`, npm `11.6.2`, pnpm `9.15.4`, corepack `0.34.2` | Ready. Matches PRD `pnpm` workspace rule. |
| **Prisma Target (`7.x` GA — npm verified 2026-12-08)** | Verified upstream (Not installed in Phase 0) | `prisma@7.10.1`, `@prisma/client@7.10.1`, `@prisma/adapter-pg@7.10.1`, `pg@8.23.1` (`engines.node = ^20.19 \|\| ^22.12 \|\| >=24.0`) | **Critical catch:** npm `prisma@latest` resolves to pre-release **`8.0.0-rc.40`**, whereas `@prisma/client@latest`, `@prisma/adapter-pg@latest`, and `prisma@prev` are stable **`7.10.1`**. Phase 2 MUST pin stable `7.x` GA (`DEC-015`). |
| **NestJS / Next.js Targets (npm verified 2026-12-08)** | Verified upstream (Not installed in Phase 0) | `@nestjs/core@12.6.3`, `@nestjs/platform-fastify@12.6.3` (`node >= 20`); `next@16.5.1` (`node >= 20.9.0`) | Compatible with local Node `v24.11.1`. |
| **Flutter / Dart / Android** | Installed | Flutter `3.47.2` (`stable`, `D:\flutter`), Dart `3.13.2`, DevTools `2.60.0`; Android SDK `36.0.0`, Platform `android-37.0`, Emulator `37.2.12.0` (`Medium_Phone_API_37.0`), JBR Java `25.0.3`, licenses accepted | Ready for Android builds & emulator testing (`adb`/`java` not on global `PATH`). |
| **iOS Toolchain (Xcode)** | **Unavailable locally** | N/A (Windows 11 host) | Requires GitHub Actions `macos-latest` CI (`flutter build ios --no-codesign`) or approved exception (`DEC-010`). |
| **Browsers / VS 2022** | Installed / Partial | Chrome `158.0.8127.108`, Edge `158.0.4370.61`; VS 2022 missing C++ workload (non-blocking for Android/iOS/Web MVP) | Ready for web dev & DevTools auditing. |
| **Docker & Compose** | Installed, **Stopped** | Docker `29.4.1`, Docker Compose `v5.1.3` | Daemon pipe `dockerDesktopLinuxEngine` unreachable; `wsl -l -v` timed out. Start Docker Desktop / WSL2 before Phase 2. |
| **Git / Antigravity CLI (`agy`)** | Installed | Git `2.49.0.windows.1` (`AwakenedFata`, 0 commits, no remote); `agy.exe` `v1.5.25` at `C:\Users\stron\.gemini\bin\agy.exe` (off-PATH) | Ready locally; GitHub remote needed in Phase 2. |
| **Credentials / Env Vars / MCP** | Unprovisioned | Zero `.env*` files, zero external service env vars set, zero connected plugin accounts, `0`-byte `mcp_config.json` | Phased provisioning tracked in `DEC-011` and `DEC-018`. |

---

## 4. Exact Files Inventory & Revision 4 Changes (Section C)

| Actual File on Disk | Revision 4 Action | Exact Summary of Changes |
|---|---|---|
| [`AGENTS.md`](../../AGENTS.md) | Updated | Formalized Section 3 Source-of-Truth & Precedence Hierarchy (`docs/PRD.md` operative PRD + approved ADRs over frozen original input spec; direct-inspection rule); replaced circular RLS sequence with fail-closed 8-step transaction-scoped RLS bootstrap sequence (`tx` + `household_members` bootstrap policy); refined persistent NestJS DB connection defaults (direct IPv6 / session pooler port `5432` IPv4; transaction pooler port `6543` only after Prisma `7.x` + `PrismaPg` + `pg` verification); updated Section 2 & 7 for proposed separate Supabase Staging & Production projects (`DEC-018`); aligned Section 11 to the 4 separated verification groups. |
| [`docs/PRD.md`](../PRD.md) | Updated | Updated header authority statement (`docs/PRD.md` operative PRD upon approval; approved ADRs govern over frozen `ZenQua_PRD_Master_Prompt_Antigravity.md`); updated Section 1.1, 6.1 & 7 for per-environment PostgreSQL topology (`DEC-018` proposed separate Staging & Production Supabase projects), fail-closed 8-step RLS bootstrap sequence eliminating circular dependency, 4 separated verification groups (Group A: 6 behavioral RLS scenarios, Group B: bootstrap policy tests, Group C: role privilege/ownership & Data API checks, Group D: BOLA/IDOR API tests), and persistent NestJS runtime DB connection defaults (`DEC-015`). |
| [`docs/DECISIONS.md`](../DECISIONS.md) | Updated | Added source-of-truth hierarchy note; kept `DEC-007` as sole actual Phase 1 entry blocker; marked `DEC-008` explicitly non-blocking for Phase 0 acceptance and global Phase 1 entry (confirm before final iOS UX spec); updated `DEC-013` with fail-closed 8-step RLS bootstrap sequence & 4 separated test groups; updated `DEC-015` with persistent NestJS runtime DB connection defaults; added **`DEC-018` (`PROPOSED`, pending user approval)** recommending separate Supabase Staging and Production projects (environment isolation, deployments, identical migration history, cost/tier constraints); updated `DEC-002` & `DEC-011`. |
| [`docs/PHASE_STATUS.md`](../PHASE_STATUS.md) | Updated | Added operative PRD hierarchy note; clarified Section 1 & 7 so `DEC-007` is the sole actual Phase 1 entry blocker and `DEC-008` is explicitly non-blocking; updated Section 3 actual repository map (including user's untouched `docs.zip`); separated Supabase Staging Project and Supabase Production Project rows in Section 6 (marked proposed `DEC-018`) with persistent NestJS connection defaults. |
| [`docs/reports/PHASE_0_REPORT.md`](PHASE_0_REPORT.md) | Updated | Updated Phase 0 Revision 4 report documenting Tasks 1–6 rationale, exact changed files, `SKILLS.md` Section 7 skill evidence, reconciled Security Review, complete-repository audit evidence, remaining blocker (`DEC-007`), gate-scheduled approvals (`DEC-018` explicitly `PROPOSED`, `DEC-008` non-blocking), and final recommendation. |
| [`SKILLS.md`](../../SKILLS.md) | Unchanged (Read & Audited) | Already consistent with Revision 4 (25 lifecycle + 1 meta-skill = 26 upstream; 18 core + 7 contextual + 1 meta-skill internal; Apple HIG non-blocking in Section 8; `DEC-007` blocker preserved). |
| [`docs/design/REFERENCES.md`](../design/REFERENCES.md) | Unchanged (Read & Audited) | Verified present (`42` lines), `0` broken links, `0` invented Awwwards URLs. |
| [`ZenQua_PRD_Master_Prompt_Antigravity.md`](../../ZenQua_PRD_Master_Prompt_Antigravity.md) | Unchanged (Directly Inspected) | Directly inspected on disk in this session (`68,576` B, `1,418` lines, genuine ZenQua header); retained unmodified as frozen original input specification. |
| `docs.zip` | Untouched (Pre-existing user archive) | Present at repo root (`42,622` B, `12/8/2026 2:40:04 PM`); untouched user review export (excluded from markdown audit). |

- **Application source code / UI / backend / DB migrations / Phase 1 work:** None created.

---

## 5. Skills Used and Verification Evidence (Section E — per `SKILLS.md` Section 7)

| Skill / Tool | Status | Actual file/path or invocation | Workflow steps followed | Evidence / output | Limitation |
|---|---|---|---|---|---|
| `using-agent-skills` (Addy Osmani meta-skill — 1 of 26 upstream) | **NOT AVAILABLE** | Not installed (`~/.gemini/config/plugins/agent-skills/` absent) | None — cannot execute uninstalled skill | Re-verified directory absence on 2026-12-08; Marketplace returned 0 results | **Blocks Phase 1 (`DEC-007`)** until installed or waived by user ADR |
| Other Phase 0 Addy Osmani lifecycle skills (`spec-driven-development`, `planning-and-task-breakdown`, `documentation-and-adrs`, `source-driven-development` — part of 25 lifecycle skills upstream; 18 core workflow + 7 contextual in `SKILLS.md`) | **NOT AVAILABLE** | Not installed (upstream `github.com/addyosmani/agent-skills` verified at **26 total**: **25 lifecycle skills + 1 meta-skill**) | None — cannot execute uninstalled skills | Re-verified local plugin directory absent on 2026-12-08 | **Blocks Phase 1 (`DEC-007`)** |
| Impeccable (`pbakaus/impeccable`) | **NOT INSTALLED** | Not installed locally or in Marketplace (24 commands / 62 detector rules verified upstream) | None (readiness & upstream README verified only) | Verified absent on 2026-12-08 | **Blocks Phase 1 (`DEC-007`)** |
| Apple HIG / Apple Design Resources | **NOT CONSULTED** *(Authorized Reference Fallback for Phase 1+)* | Official URLs (<https://developer.apple.com/design/human-interface-guidelines/>, <https://developer.apple.com/design/resources/>); no Apple Design skill installed | Verified absence of Apple Design skill; recorded non-blocking fallback in `DEC-008` & `docs/design/REFERENCES.md` | Placeholder documented; no iOS UI designed in Phase 0 | Non-blocking (authorized by Original Spec Section 11.3 & `SKILLS.md` Section 8; confirm before final iOS UX spec) |
| `agy-customizations` (Antigravity built-in) | **USED** | `C:\Users\stron\.gemini\antigravity\builtin\skills\agy-customizations\SKILL.md` (Antigravity `v1.5.25`) | Read in full (109 lines) during Phase 0 to verify discovery roots & precedence | Informed governance placement and skill verification | Platform utility only; not a substitute for Addy Osmani workflows |
| `plugin` (Antigravity built-in) | **USED** | `C:\Users\stron\.gemini\antigravity\builtin\skills\plugin\SKILL.md` (Antigravity `v1.5.25`) | Read in full (309 lines) during Phase 0 to verify plugin bundle anatomy & guardrails | Informed plugin audit | Platform utility only |
| `find-skills` (`vercel-labs/skills`) | **USED** | `C:\Users\stron\.agents\skills\find-skills\SKILL.md` (lock v3, hash `76a98a285cb0434f3d39e1a873823556330e398b`, installed `2026-10-04`) | Read in full (141 lines) and audited `.skill-lock.json` | Verified installed open-skills inventory | Discovery utility only |
| `chrome-devtools-plugin` (6 skills) | **NOT RELEVANT (Phase 0)** | `C:\Users\stron\.gemini\config\plugins\chrome-devtools-plugin\` (`v1.10.1`) | Audited `plugin.json` and frontmatter only; not executed in Phase 0 | Confirmed installed for Phases 4 & 7 | No running web app in Phase 0 |

### Required Skill-Evidence Disclosures (`SKILLS.md` Section 7)
- **Skills discovered but not used:** 11 additional mounted Antigravity built-ins (`antigravity-guide`, `automation`, `conversations`, `generative_ui`, `mcp-app-development`, `migrate-agent-settings`, `migrate-workflows`, `run-workflow`, `swarm_monitor`, `swarm_pane`, `ui-plugin-navigation`) and 2 unmounted legacy `.claude\skills` junctions (`browser-automation`, `game-development`).
- **Expected skills unavailable & blocking impact:** Addy Osmani Agent Skills (25 lifecycle skills + 1 `using-agent-skills` meta-skill = 26 total upstream; 18 core workflow + 7 contextual + 1 meta-skill in `SKILLS.md`) and Impeccable (24 commands / 62 detector rules) remain `NOT INSTALLED`, which **BLOCKS** Phase 1 entry per `SKILLS.md` Section 8 and `DEC-007`.
- **Verification commands executed:** Direct `Get-ChildItem` audit of `~/.gemini/config/plugins`, `~/.agents/skills`, workspace `.agents`/`.agent`, direct file inspection of `ZenQua_PRD_Master_Prompt_Antigravity.md`, and complete-repository markdown link & consistency audit.
- **Non-fabrication statement:** No skill installation, discovery, execution, file verification, or repository audit result was fabricated.

---

## 6. Technical Rationale for Revision 4 Resolutions (Section D)
- **Task 1 — Eliminating RLS Bootstrap Circular Dependency (`AGENTS.md`, `PRD.md`, `DEC-013`):** Checking `household_members` before opening a transaction and setting `app.current_user_id` created a circular dependency under fail-closed `FORCE ROW LEVEL SECURITY` for the `NOBYPASSRLS` runtime role `zenqua_app_runtime`. The reconciled 8-step sequence opens the Prisma interactive transaction immediately after JWT verification, sets transaction-local `app.current_user_id` from the verified JWT `sub`, queries `household_members` through the same `tx` under a dedicated user-scoped bootstrap `SELECT` policy (`user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid`), fails closed (immediate rollback, no `app.current_household_id`, HTTP `403`/`404`) if unauthorized, sets `app.current_household_id` strictly from verified DB membership, runs all tenant queries via the same `tx`, and commits/rolls back before returning.
- **Task 2 — Separate Supabase Staging & Production Projects (`DEC-018` — `PROPOSED`, Not Self-Approved):** Sharing one Supabase database between staging and production mixes staging/demo/load-test accounts with real production data, breaks safe Phase 8 migration rehearsal and backup/restore/rollback drills, and couples environment secrets/Auth issuers. `DEC-018` recommends two separate Supabase projects (Staging and Production, each with independent Auth & PostgreSQL, applying the exact same immutable Prisma migration history, zero shared data) plus isolated local Docker PostgreSQL for dev/CI, while candidly noting free-tier limits (up to 2 free projects, auto-pause, manual backups vs. paid production tiers).
- **Task 3 — Persistent NestJS Runtime DB Connection Defaults (`DEC-015`, `PRD.md`, `AGENTS.md`):** Unlike ephemeral serverless functions, ZenQua's NestJS modular monolith runs in persistent containers with an explicit `pg.Pool` (`@prisma/adapter-pg`). Defaulting to direct port `5432` (when IPv6 is available) or Supavisor shared session pooler port `5432` (for IPv4-only persistent hosting) avoids prepared-statement and session-pooling surprises; shared transaction pooler port `6543` is gated on explicit Prisma `7.x` + `PrismaPg` + `node-postgres` compatibility testing (including prepared statements), and transaction pooler is strictly prohibited for Prisma Migrate.
- **Task 4 — `DEC-008` Non-Blocking Clarification (`DECISIONS.md`, `PHASE_STATUS.md`, `PHASE_0_REPORT.md`):** Clarified that `DEC-008` (Apple HIG fallback) is confirmed before final iOS UX specification and does **not** block Phase 0 acceptance or global Phase 1 entry; `DEC-007` remains the sole actual Phase 1 entry blocker.
- **Task 5 — Source-of-Truth Hierarchy (`AGENTS.md`, `PRD.md`, `DECISIONS.md`, `PHASE_STATUS.md`):** Explicitly codified that `docs/PRD.md` is the operative PRD upon Phase 0 approval, approved ADRs govern material changes and take precedence over historical wording in frozen `ZenQua_PRD_Master_Prompt_Antigravity.md`, and master prompt verification is only claimed after direct on-disk inspection.
- **Task 6 — Four Separated Verification Groups (`AGENTS.md`, `PRD.md`, `DEC-013`):** Decoupled the 6 behavioral tenant-scoped RLS scenarios (Group A) from user-scoped bootstrap policy tests (Group B), role privilege/ownership & Supabase Data API permission checks (Group C), and API-level cross-household BOLA/IDOR tests (Group D) consistently across every document.

---

## 7. Complete-Repository Audit & Verification Evidence (Section F)

| Check / Command Executed | Result | Verified Evidence |
|---|---|---|
| Initial workstation, Git, `flutter doctor -v`, Docker, hardware/AVD, credentials, MCP, live GitHub skills & live npm Prisma `7.10.1` audits | **PASS** *(Docker daemon `FAIL` finding preserved)* | Node `24.11.1`, pnpm `9.15.4`, Flutter `3.47.2`, Dart `3.13.2`, Android SDK `36.0.0`, Chrome `158.0.8127.108`, Docker `29.4.1` (stopped), `C:` `11.51 GB` free, `D:` `39.35 GB` free, Prisma `7.10.1` GA vs. `prisma@latest = 8.0.0-rc.40`, Addy Osmani `26` skills (`25` lifecycle + `1` meta-skill), Impeccable `24` commands / `62` rules. |
| Direct on-disk inspection of `ZenQua_PRD_Master_Prompt_Antigravity.md`, all 7 baseline docs & local skill directories | **PASS** | `ZenQua_PRD_Master_Prompt_Antigravity.md` directly inspected (`68,576` B, `1,418` lines, genuine ZenQua header); Addy Osmani & Impeccable remain `NOT INSTALLED`; `chrome-devtools-plugin` `v1.10.1` & `find-skills` remain installed. |
| Complete-repository Revision 4 audit (`Get-ChildItem`, `[regex]::Matches`, `Select-String` across all 8 `.md` files) | **PASS** | Verified **all `8` markdown files** (`AGENTS.md` 15, `SKILLS.md` 11, `docs/PRD.md` 12, `docs/DECISIONS.md` 16, `docs/PHASE_STATUS.md` 12, `docs/design/REFERENCES.md` 4, `docs/reports/PHASE_0_REPORT.md` 12, `ZenQua_PRD_Master_Prompt_Antigravity.md` 0): **`82` relative links checked, `0` broken**; **`0` hits** across all 8 negative consistency checks (legacy brand, stale skill counts, `0 Critical`, unverified empty-schema PostgREST SQL, legacy `directUrl`, obsolete install flags, missing local doc, stale shared staging/prod DB wording); positive presence checks verified for `household_members` bootstrap, Groups A–D, and `DEC-018`; exact `9` workspace files (`8` markdown + untouched user `docs.zip`; zero code/migrations/Phase 1 work). |

---

## 8. Security Review (Section G — Reconciled with `docs/PRD.md` Section 8 Risk Register)

> **Important Governance Statement:** Documentation is NOT proof of security implementation. Architecture controls specified in Phase 0 remain **unimplemented and unverified** until built and tested in Phases 2–7.

### 8.1 Security Implementation Findings (Phase 0 Workspace Audit)
- **Workspace Findings:** `0` leaked credentials, `.env` files, or insecure source-code implementations detected in the current documentation-only workspace (no application source code, backend endpoints, or database schemas exist yet to test).
- **Pre-Phase-2 Hygiene Note:** `.gitignore` does not yet exist; it MUST be created first in Phase 2 before any `.env` file, key, or dependency cache is introduced.

### 8.2 Security Architecture Controls Documented (To Be Implemented & Verified in Phases 2–7)
- Official Supabase Data API disablement (Data API off, auto-exposure of new tables off, application schemas unexposed) + revocation & catalog audit of `anon`/`authenticated` existing/default grants and role memberships (`DEC-013`).
- Least-privilege separation between PostgreSQL migration role (`DIRECT_URL`, DDL owner, CI/ops only) and runtime role (`zenqua_app_runtime`, `DATABASE_URL`, non-superuser, non-owner, `NOBYPASSRLS`, DML only).
- Mandatory fail-closed 8-step transaction-scoped `ENABLE` + `FORCE ROW LEVEL SECURITY` bootstrap & execution sequence through the same transaction-scoped Prisma client `tx` (eliminating circular bootstrap dependency and prohibiting global `PrismaClient` bypass), verified across all 4 separated test groups (Groups A–D, `DEC-013`).
- Proposed separate Supabase Staging and Production projects (`DEC-018`) to isolate Auth users, secrets, demo seed data, load tests, and migration rehearsals from production.
- Server-only `GROQ_API_KEY` with PII stripping, strict budgets, schema validation, and deterministic fallbacks (`DEC-004`).
- Conditional CSV export formula-injection neutralization, RBAC checks, rate limiting, and row/streaming caps (`DEC-012`).

### 8.3 Residual Project Security & Governance Risks (Synchronized with [`docs/PRD.md`](../PRD.md) Section 8)
| Risk ID | Severity | Status | Why Still Open |
|---|---|---|---|
| **R-09** | **Critical** | **OPEN** | Cross-household BOLA/IDOR leakage, Supabase Data API exposure, or privileged DB role bypassing RLS remains **Critical** until implemented AND proven via automated Groups A–D security/RLS/BOLA integration tests (Phases 3 & 7). |
| **R-01** | **High** | **OPEN** | Mandatory external skills (`addyosmani/agent-skills`, `pbakaus/impeccable`) remain `NOT INSTALLED` (`DEC-007` blocks Phase 1). |
| **R-02** | **High** | **OPEN** | Windows 11 workstation cannot compile iOS binaries natively (`DEC-010` pending Phase 2 CI setup). |
| **R-03** | **High** | **OPEN** | External services & credentials (GitHub, Supabase Staging/Production projects per `DEC-018`, Groq, cloud hosting) remain unprovisioned (`DEC-011`). |
| **R-08** | **High** | **OPEN** | Cross-platform divergence risk between Next.js and Flutter remains High until OpenAPI contract, parity matrix, and cross-platform tests are verified (Phases 1–7). |
| **R-04, R-05, R-06, R-07, R-10, R-11, R-12** | **Medium** *(all 7)* | **OPEN** | Docker daemon stopped & `C:` `11.51 GB` free (`R-04`), Groq quotas (`R-05`), meter input/reset/overlap accuracy (`R-06`), sparse reading cold-start (`R-07`), UAS scope density (`R-10`), Prisma `8.0.0-rc.*` pin & Node 24 compatibility (`R-11`), evidence-only Green Computing (`R-12`). |

---

## 9. Performance & Green Computing (Section H)
- **Metrics Collected:** Not measured — zero runnable application code in Phase 0.
- **Baseline Controls:** Evidence-only Green Computing rules remain codified in [`AGENTS.md`](../../AGENTS.md) and [`docs/PRD.md`](../PRD.md).

---

## 10. Cross-Platform Parity (Section I)
- **Web / Mobile:** Not started (Phases 4 & 5).
- **Shared API / Data Verification:** Locked to single NestJS `/api/v1` OpenAPI contract, Prisma `7.x`, and one primary PostgreSQL database per environment (`DEC-002`, `DEC-013`, `DEC-015`, proposed `DEC-018`).
- **Parity Matrix (`docs/platform-parity.md`) Updated:** `NO` (Phase 1 deliverable).

---

## 11. Revised Acceptance Criteria Checklist (Section J)

| # | Criterion | Status | Evidence |
|---|---|---|---|
| 1 | Task 1 — RLS bootstrap circular dependency eliminated with fail-closed 8-step sequence (`tx` + `household_members` user-scoped bootstrap policy) and bootstrap tests defined | **PASS** | Reconciled in `AGENTS.md`, `docs/PRD.md` Section 6.1, and `docs/DECISIONS.md` (`DEC-013`). |
| 2 | Task 2 — Separate Supabase Staging & Production projects evaluated and proposed as `DEC-018` (`PROPOSED`, not self-approved) covering isolation, deployments, migration history & cost constraints | **PASS** | Added `DEC-018` (`PROPOSED`) in `docs/DECISIONS.md`; aligned `AGENTS.md`, `docs/PRD.md`, and `docs/PHASE_STATUS.md`. |
| 3 | Task 3 — Persistent NestJS runtime DB connection defaults refined (direct IPv6 / session pooler port `5432` IPv4; transaction pooler port `6543` only after exact Prisma `7.x` + `PrismaPg` + `pg` compatibility testing; never transaction pooler for migrations) | **PASS** | Reconciled in `AGENTS.md`, `docs/PRD.md` Section 6.1, `DEC-015`, and `docs/PHASE_STATUS.md`. |
| 4 | Task 4 — `DEC-008` (Apple HIG fallback) retained for confirmation before final iOS UX spec and explicitly marked non-blocking for Phase 0 acceptance & global Phase 1 entry; `DEC-007` remains sole actual Phase 1 entry blocker | **PASS** | Reconciled in `docs/DECISIONS.md`, `docs/PHASE_STATUS.md`, and `PHASE_0_REPORT.md`. |
| 5 | Task 5 — Source-of-truth hierarchy formalized (`docs/PRD.md` operative PRD + approved ADRs over frozen `ZenQua_PRD_Master_Prompt_Antigravity.md`; direct inspection rule enforced) | **PASS** | Reconciled in `AGENTS.md` Section 3 & 4, `docs/PRD.md` header, `docs/DECISIONS.md`, and `docs/PHASE_STATUS.md`; master prompt directly inspected on disk. |
| 6 | Task 6 — Six behavioral RLS scenarios separated cleanly from bootstrap policy tests, role privilege/ownership & Data API permission checks, and BOLA/IDOR API tests consistently across all docs | **PASS** | Consistent 4-group verification matrix (Groups A–D) codified in `AGENTS.md`, `docs/PRD.md`, `DEC-013`, and `PHASE_0_REPORT.md`. |
| 7 | All 10 phases, locked architecture & technology baselines, verified findings, and complete-repo link/consistency audit preserved with zero code/migrations/Phase 1 work | **PASS** | Verified by complete-repository audit (Section 7). |
| 8 | Actual Phase 1 Entry Blocker — Mandatory Addy Osmani Agent Skills & Impeccable installed, reloaded, and verified discoverable (`DEC-007`) | **BLOCKED** | Both packages remain `NOT INSTALLED`; not self-approved; Phase 1 entry strictly blocked. |
| 9 | Automated application tests, migrations & runtime benchmarks | **NOT APPLICABLE** | Strictly prohibited in Phase 0. |

---

## 12. Remaining Blockers, Required User Approvals & Recommendation (Sections K, L, M, N)

### Sole Actual Phase 1 Entry Blocker
- **`DEC-007` (`OPEN — BLOCKER`):** Addy Osmani Agent Skills (25 lifecycle skills + 1 `using-agent-skills` meta-skill = 26 total) and Impeccable (24 commands / 62 detector rules) remain `NOT INSTALLED`.
  - **Option A (Recommended):** Install both packages (`& "$env:USERPROFILE\.gemini\bin\agy.exe" plugin install https://github.com/addyosmani/agent-skills.git` and `npx impeccable install`), reload Antigravity, and verify discovery before Phase 1.
  - **Option B:** Explicitly authorize a formal written waiver ADR per `SKILLS.md` Section 8.

### Gate-Scheduled Decisions Requiring Explicit User Approval (Zero Self-Approved)
- **Needed Now (Phase 0 Acceptance & Phase 1 Entry):**
  1. Explicit Phase 0 gate command: **`APPROVE PHASE 0`**, **`REVISE PHASE 0`**, or **`BLOCK PHASE 0`**.
  2. **`DEC-007` (`OPEN — BLOCKER`):** Resolve before Phase 1 entry (install + verify OR approve written waiver ADR).
- **Needed During Phase 1 (Non-Blocking for Phase 0 Acceptance or Global Phase 1 Entry):**
  3. **`DEC-017` (`OPEN`):** Decide before final Phase 1 assistant UI & copy approval (`Tirta AI` under `ZenQua` vs. rename).
  4. **`DEC-008` (`PROPOSED` — Non-Blocking):** Confirm official Apple HIG reference fallback before final iOS UX specification.
- **Scheduled at Future Phases (Not Required Prematurely in Phase 0):**
  - **Phase 2:** `DEC-010` (iOS CI setup), `DEC-015` (Prisma `7.x` GA + persistent NestJS connection defaults).
  - **Before Phase 3 / Staging Provisioning (Lock Before Phase 8):** **`DEC-018` (`PROPOSED`)** — separate Supabase Staging & Production projects (environment isolation, deployments, migration promotion, cost constraints).
  - **Phase 3:** `DEC-009` (canonical unit & meter reset schema), `DEC-013` (Supabase security, official Data API disablement, role separation, fail-closed 8-step RLS bootstrap & 4 test groups), `DEC-016` (non-overlapping meter aggregation).
  - **Before Invite/Export Implementation:** `DEC-012` (`[DEMO MODE]` invitations & security-gated CSV export).
  - **Before Final Product Semantics & Phase 6 Calibration:** `DEC-014` (`forecast_sufficiency_status` / `anomaly_baseline_status`, household daily target, Phase 6 anomaly minimum absolute threshold calibration).
  - **Phased Service Provisioning (Phases 2, 3, 6, 8):** `DEC-011`.

### Demo Instructions (Section L)
Not applicable for Phase 0 (documentation & reconnaissance only). Review the 8 markdown baseline files listed in Section 4.

### Final Phase 0 Recommendation
- **Phase 0 Deliverables Completion:** **`COMPLETE`** — Phase 0 baseline documentation is **`READY FOR USER REVIEW`** for Phase 0 acceptance (`APPROVE PHASE 0`).
- **Phase 1 Entry Gate:** **`BLOCKED`** — Phase 1 MUST NOT start until **`DEC-007`** is resolved (installation verified or user-approved waiver ADR).

Execution is stopped. Waiting for explicit user review and approval.


---

## Addendum — Phase 0 Approval & Revision 5 Housekeeping (2026-12-08)

### 1. Gate & Decision Updates
- **Phase 0 User Acceptance:** **`APPROVED`** (`APPROVE PHASE 0`, 2026-12-08).
- **Phase 1 Entry Gate:** **`READY — NOT STARTED`** (`DEC-007` **RESOLVED**; paused until user explicitly sends **`RUN PHASE 1`**).
- **Approved / Resolved Decisions:** `DEC-007` (`RESOLVED`), `DEC-008` (`APPROVED` — Apple HIG reference fallback), `DEC-017` (`APPROVED` Option A — `Tirta AI` under `ZenQua`, both temporary working names), `DEC-010` (`APPROVED` Option A — GitHub Actions `macos-latest` `flutter build ios --no-codesign` in Phase 2), `DEC-015` (`APPROVED` — pin Prisma `7.x` GA, re-verify at Phase 2), `DEC-018` (`APPROVED` Option A — separate Supabase Staging and Production projects).
- **Retained at Target Phases (Not Locked Yet):** `DEC-009`, `DEC-011` (Custom SMTP added), `DEC-012`, `DEC-013`, `DEC-014`, `DEC-016`.
- **New `PROPOSED` Decisions Added (Zero Self-Approvals):**
  - **`DEC-019` (`PROPOSED`, before Phase 3 schema lock):** Non-bootstrap fail-closed RLS paths (first household + `OWNER`, non-member invite acceptance via SHA-256 `token_hash`, active co-member + `profiles` listing, `households`/`household_invitations` policies; zero `BYPASSRLS`/`service_role` in runtime; tested in Groups A–D).
  - **`DEC-020` (`PROPOSED`, before Phase 3 Auth):** Supabase Auth Custom SMTP transactional email delivery (built-in mailer capped at 2 emails/hour team-only; verified free tiers: Resend 3,000/mo & 100/day, Brevo 300/day; staging/demo strategy + SMTP tracked in `DEC-011`).
  - **`DEC-021` (`PROPOSED`, before Phase 8):** UAS demo location & demo seed isolation (Option A recommended: Staging environment per `DEC-018` with hard non-production seed guard + `>= 10` valid consecutive intervals per meter for `R-07`, vs. Option B labeled production demo tenant trade-off).
- **Files Changed in Revision 5:** [`SKILLS.md`](../../SKILLS.md) (header label/status only; policy body unchanged), [`docs/DECISIONS.md`](../DECISIONS.md), [`docs/PHASE_STATUS.md`](../PHASE_STATUS.md), and this addendum in [`docs/reports/PHASE_0_REPORT.md`](PHASE_0_REPORT.md). [`ZenQua_PRD_Master_Prompt_Antigravity.md`](../../ZenQua_PRD_Master_Prompt_Antigravity.md) untouched; zero code, `apps/`, `packages/`, `infra/`, or Phase 1 artifacts created.

### 2. Skills Used and Verification Evidence (Revision 5 — per `SKILLS.md` Section 7)

| Skill / Tool | Status | Actual file/path or invocation | Workflow steps followed | Evidence / output | Limitation |
|---|---|---|---|---|---|
| `using-agent-skills` (Addy Osmani meta-skill) | **USED** | `C:\Users\stron\.gemini\config\plugins\agent-skills\skills\using-agent-skills\SKILL.md` (`v0.6.19`, commit `57d90c8`) | Read in full (194 lines); routed Revision 5 housekeeping to `documentation-and-adrs` and `source-driven-development` | Verified active plugin via `agy.exe plugin list` (exit `0`: `agent-skills (enabled, 0.6.19) — Components: 26 skills, 5 agents`) and disk scan | Legacy short wrappers affected upstream; use exact skill names |
| `documentation-and-adrs` (Addy Osmani) | **USED** | `C:\Users\stron\.gemini\config\plugins\agent-skills\skills\documentation-and-adrs\SKILL.md` (`v0.6.19`, commit `57d90c8`) | Read in full (324 lines); matched existing `DEC-XXX` convention, preserved trade-offs/alternatives, appended dated addendum instead of rewriting report | Updated `docs/DECISIONS.md` (`DEC-019`–`DEC-021`), `docs/PHASE_STATUS.md`, and appended this addendum | Formal `docs/ADR/` files begin in Phase 2 per roadmap |
| `source-driven-development` (Addy Osmani) | **USED** | `C:\Users\stron\.gemini\config\plugins\agent-skills\skills\source-driven-development\SKILL.md` (`v0.6.19`, commit `57d90c8`) | Read in full (218 lines); fetched official Supabase Auth SMTP, Resend pricing, and Brevo pricing docs rather than relying on memory or blogs | Grounded `DEC-020` with official URLs and exact verified quotas (Supabase 2/hr team-only; Resend 3,000/mo & 100/day; Brevo 300/day) | Re-verify SMTP limits before Phase 3 provisioning |
| `impeccable` (Project-scoped skill) | **USED (Readiness Verification Only)** | `d:\smart-water-conservation\.agent\skills\impeccable\SKILL.md` (`v4.13.2`, launcher `0.1.36`) | Read in full (91 lines) and inspected `reference/` + `scripts/VERSION` + `.agents/hooks.json` + `.impeccable/config.local.json` to verify `DEC-007` | Confirmed installed, discoverable in Antigravity, exposing 24 commands & native iOS/Android references; no UI work run in Phase 0 | Windows PowerShell uses `.agent/skills/impeccable/scripts/impeccable.cmd` in Phase 1+ |
| Apple HIG / Apple Design Resources | **NOT CONSULTED (Rev 5)** | Official URLs (<https://developer.apple.com/design/human-interface-guidelines/>, <https://developer.apple.com/design/resources/>) | Recorded `DEC-008` as `APPROVED` reference fallback | No iOS UI design performed in Phase 0 | Reference fallback only, not an installed skill |
| `chrome-devtools-plugin` (6 skills) | **NOT RELEVANT (Rev 5)** | `C:\Users\stron\.gemini\config\plugins\chrome-devtools-plugin\` (`v1.10.1`) | Confirmed enabled via `agy.exe plugin list` (exit `0`, 6 skills); not executed | Applicable in Phases 4 & 7 | No running web app in Phase 0 |

- **Skills discovered but not used in Revision 5:** Remaining 23 Addy Osmani skills (`spec-driven-development`, `planning-and-task-breakdown`, `incremental-implementation`, `test-driven-development`, `api-and-interface-design`, `frontend-ui-engineering`, `code-review-and-quality`, `security-and-hardening`, `performance-optimization`, `accessibility-engineering`, `browser-testing-with-devtools`, `debugging-and-error-recovery`, `git-workflow-and-versioning`, `ci-cd-and-automation`, `observability-and-instrumentation`, `shipping-and-launch`, `code-simplification`, `constraint-driven-development`, `context-engineering`, `deprecation-and-migration`, `doubt-driven-development`, `idea-refine`, `interview-me`), `find-skills`, and 13 Antigravity built-ins — excluded under the smallest-relevant-set policy for documentation housekeeping.
- **Specialist subagents / personas installed (reported separately from skills):** 5 personas in `agent-skills` `v0.6.19` (`accessibility-auditor`, `code-reviewer`, `security-auditor`, `test-engineer`, `web-performance-auditor`) — none invoked in Revision 5.
- **Verification commands executed:** `& "$env:USERPROFILE\.gemini\bin\agy.exe" plugin list` (exit `0`, 6s timeout guard), `git -C "$env:USERPROFILE\.gemini\config\plugins\agent-skills" rev-parse --short HEAD` (`57d90c8`), filesystem audits of `C:\Users\stron\.gemini\config\plugins\agent-skills\` & `d:\smart-water-conservation\.agent\skills\impeccable\`, official web searches (`supabase.com`, `resend.com`, `brevo.com`), and post-edit markdown link check.
- **Non-fabrication statement:** No skill installation, discovery, execution, command output, or vendor quota in this addendum was fabricated.
