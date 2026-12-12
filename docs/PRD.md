# ZenQua — Product Requirements Document & Project Charter

**Project:** UAS Green Computing and Sustainable AI  
**Theme:** Smart Water Conservation  
**Working Name:** ZenQua *(temporary product working name)* · **Assistant Working Name:** Tirta AI *(temporary assistant sub-name under ZenQua; trademark/domain availability unchecked — naming confirmation tracked in `DEC-017`)*  
**Baseline Version:** 1.0 (Phase 0 Revision 4)  
**Status:** Phase 0 Revision 4 — Deliverables Complete; Pending User Acceptance (`DEC-007` Blocks Phase 1 Entry)  
**Document Authority:** **Operative PRD** (upon Phase 0 approval). Approved ADRs (`docs/ADR/`, formally approved entries in [`docs/DECISIONS.md`](DECISIONS.md)) govern changes; where historical wording in the frozen original input specification ([`ZenQua_PRD_Master_Prompt_Antigravity.md`](../ZenQua_PRD_Master_Prompt_Antigravity.md)) conflicts with this operative PRD or approved ADRs, this operative PRD and approved ADRs take precedence.  
**Companion Governance:** [`AGENTS.md`](../AGENTS.md) · [`SKILLS.md`](../SKILLS.md) · [`DECISIONS.md`](DECISIONS.md) · [`PHASE_STATUS.md`](PHASE_STATUS.md) · [`REFERENCES.md`](design/REFERENCES.md)  
**Date:** 2026-12-08

---

## 1. Project Charter

### 1.1 Executive Summary
ZenQua is a data-driven household water conservation platform that helps household members record meter readings, understand consumption trends, set daily water usage goals, detect unusual usage patterns, and receive grounded, personalized water-saving guidance.

ZenQua delivers two synchronized client applications over one unified backend:
1. **Mobile App:** Flutter (Android and iOS).
2. **Web App:** Next.js (desktop, tablet, and mobile browsers).

Both platforms consume **one NestJS modular-monolith backend**, **one versioned OpenAPI REST contract (`/api/v1`)**, **one PostgreSQL primary database per environment** (Supabase PostgreSQL managed via Prisma `7.x` + `@prisma/adapter-pg`, with separate Supabase Staging and Production projects proposed in `DEC-018` pending user approval; isolated local Docker PostgreSQL for local development/CI), **one Supabase Auth identity layer per environment**, and **one deterministic server-side business logic engine**.

### 1.2 Problem Statement
Households rarely have an accessible, consistent way to monitor water consumption. Water meters are checked infrequently, delaying awareness of rising usage, wasteful routines, or unusual usage spikes. Generic water-saving tips rarely connect to a household's actual consumption behavior.

### 1.3 Product Vision
Make household water conservation measurable, understandable, and actionable through a cross-platform, resource-efficient application that uses AI responsibly and transparently.

### 1.4 Core Product Principles
- **One Source of Truth:** PostgreSQL and the NestJS API own all data and calculations.
- **Cross-Platform Parity:** Identical business rules, metrics, and core capabilities on Web and Mobile.
- **Evidence-Based AI:** AI explains and recommends strictly from server-supplied aggregated data and approved knowledge snippets.
- **Deterministic Calculations:** Usage deltas, daily rates, target progress, forecasts, and per-meter anomaly detection are computed deterministically on the backend—never invented by an LLM.
- **Privacy by Design:** Minimal personal data collection, strict household tenant isolation, disabled Supabase Data API with least-privilege non-owner `NOBYPASSRLS` runtime role + forced tenant-scoped RLS, and PII stripping before AI inference.
- **Green Computing:** Bounded queries, narrow payloads, lazy-loaded visual components, caching where safe, and strictly bounded AI inference.
- **Progressive Scalability:** Start with an operable modular monolith; introduce distributed components (e.g., Redis) only when topology or measured metrics require them.

---

## 2. Objectives, KPIs, Scope & Non-Goals

### 2.1 Primary Objectives
1. Deliver a demonstrable Smart Water Conservation application on both Flutter and Next.js.
2. Enable consistent household water meter recording and monitoring.
3. Provide identical dashboard metrics and usage analytics across web and mobile from one data source.
4. Implement Groq-powered AI features (**Tirta AI Assistant** chatbot — naming decision tracked in `DEC-017` — and **Smart Recommendations**) backed by deterministic usage analytics, forecasting, and per-meter anomaly detection.
5. Demonstrate Green Computing and Sustainable AI through verifiable technical controls and measurements (without fabricated environmental impact numbers).
6. Build a secure, testable, observable, and maintainable engineering foundation.

### 2.2 Product KPIs
- Users complete onboarding, create a household, register a water meter, and submit their first cumulative meter reading.
- Web and mobile dashboards show identical metrics for the same account, household, and date range.
- Dashboard accurately displays consumption, target progress, trends, and independent `forecast_sufficiency_status` / `anomaly_baseline_status` states without inventing numbers when data is absent.
- Every anomaly alert and recommendation exposes transparent reasoning/evidence.
- Tirta AI Assistant responds in Bahasa Indonesia and refuses to fabricate readings or facts outside backend-provided context.
- Core non-AI features (meter logging, history, dashboard, goals, deterministic alerts) remain operational when Groq is unavailable or disabled.
- All private API endpoints enforce authentication, household/object-level authorization, and non-bypassed database isolation.
- Every phase (0–9) produces verifiable test evidence, skill-usage evidence (per [`SKILLS.md`](../SKILLS.md)), and a formal phase report.

### 2.3 MVP Scope Classification (Scope Validation)

| Priority Tier | Scope Included | Source Traceability |
|---|---|---|
| **Core MVP (Must-Have)** | Auth (Sign up/in/out, password reset via Supabase Auth), Onboarding, Household & Members (`OWNER`/`MEMBER`), Water Meters (manual source, explicit units, non-overlapping household aggregation rule), Meter Readings (chronology/reset validation & audit logs), Dashboard (measured vs. estimated labels), Household Daily Goals/Targets, Analytics & Usage Summary, Transparent Usage Forecast (independent `forecast_sufficiency_status`), Per-Meter Statistical Anomaly Detection (independent `anomaly_baseline_status`, >=7 intervals per meter, Phase-6 calibrated minimum absolute threshold), Rules-Based + Groq Smart Recommendations, Tirta AI Assistant (with strict budgets & deterministic fallback), Cross-platform Parity (Web + Mobile), Security & Observability baseline. | Mandatory baseline across Phases 1–9 per Source Spec Sections 1–10. |
| **Conditional / Demo-Labeled MVP** | 1. **Household member invitations:** Tokenized backend invite workflow (`household_invitations`, expiration, audit log). If SMTP/email delivery is not configured, display an explicit **`[DEMO MODE — Email Not Sent]`** copyable invite link/code to the `OWNER` (never claim an email was sent).<br>2. **CSV usage export:** Included only when schedule and security controls are verified (household RBAC check, rate limiting, bounded date/row streaming caps, and **CSV formula-injection sanitization** for cells beginning with `=`, `+`, `-`, `@`, `\t`, `\r`).<br>3. **iOS binary verification:** Because the local workstation runs Windows 11, native iOS build verification relies on GitHub Actions `macos-latest` (`flutter build ios --no-codesign`) unless deferred via approved ADR (`DEC-010`). | Explicitly bounded in Source Spec Sections 4.2, 4.7, and Phase 5 Gate; detailed in this document Sections 4.1 (items 2 & 7) and Section 9 (`DEC-010`, `DEC-012`). |

### 2.4 Explicit Non-Goals (Out of Scope for MVP)
The following MUST NOT be silently added:
- Physical IoT hardware integration (ultrasonic sensors, flow meters, ESP32, MQTT). Schema may prepare `source: MANUAL | CSV | IOT`, but MVP must never claim real sensor telemetry.
- Hierarchical parent-child meter tree net-flow subtraction (e.g., `parent_meter_id` automatic delta deduction); MVP enforces explicit non-overlapping flow aggregation via `contributes_to_household_total` (`DEC-016`).
- Water utility billing payments or direct PDAM/utility API integrations.
- Geographic pipe network mapping or spatial leak localization.
- Definitive technical diagnosis that a pipe is leaking.
- Trained machine-learning forecasting or anomaly models without sufficient labeled datasets.
- Microservices, Kubernetes, service mesh, or complex distributed infrastructure unmotivated by measured load.
- Unverified energy, kWh, or CO2/carbon savings claims without verified instrumentation and methodology.

---

## 3. Target Users & Access Model

### 3.1 User Personas
- **Household Owner (`OWNER`):** Creates and configures households (name, IANA timezone, optional household size), sets household daily consumption targets, manages meters (including independent vs. non-aggregated sub-meter flags), invites/removes members, and reviews all insights.
- **Household Member (`MEMBER`):** Views household data, records meter readings, reviews alerts/recommendations, and interacts with the AI assistant within household scope.
- **Project Demo Admin:** Operates isolated demo/seed datasets for UAS presentation only; does **not** hold implicit backdoor access to private user households.

### 3.2 Multi-Tenant Authorization Policy
- All operational domain entities (`water_meters`, `meter_readings`, `consumption_goals`, `alerts`, `recommendations`, `chat_sessions`, `audit_logs`) are scoped to a `household_id`.
- A single user account may belong to one or more households via `household_members`.
- Backend guards MUST verify both JWT identity and household membership + role (`OWNER` vs. `MEMBER`) on every request. Frontend UI hiding is never treated as a security control.
- Database-layer isolation (`DEC-013`): Supabase Data API is disabled for application tables, `anon`/`authenticated` grants (existing and default) are revoked, and the NestJS runtime uses a dedicated non-owner `NOBYPASSRLS` PostgreSQL role subject to `ENABLE` + `FORCE ROW LEVEL SECURITY` policies bound to transaction-local session context (`set_config(..., true)`).

---

## 4. Functional Requirements & Screen Inventory

### 4.1 Functional Domains
1. **Authentication & Onboarding:** Supabase Auth sign up/in/out, session refresh, password reset; create household, configure IANA timezone and initial daily target, register initial water meter, clear empty states.
2. **Household & Members:** View/update household profile and IANA timezone; view member list & roles; invite members via secure tokenized backend workflow (if SMTP is not configured, provide explicit **`[DEMO MODE — Email Not Sent]`** shareable invite link/code — never claim email delivery occurred); remove members (`OWNER` only, preventing removal of the sole remaining `OWNER`).
3. **Water Meters & Non-Overlapping Aggregation (`DEC-009`, `DEC-016`):**
   - Create, view, edit name/location label, deactivate/reactivate meters. Each meter declares an explicit source unit (`LITER` or `CUBIC_METER`). Backend preserves raw reading values and source unit alongside decimal-safe canonical liter conversions (`1 m³ = 1,000 L`) through one backend conversion service. MVP UI enables `MANUAL` input only while keeping schema extensible for `CSV`/`IOT`.
   - **Non-Overlapping Flow Rule (MVP):** All active meters contributing to household totals (`contributes_to_household_total = true`) MUST represent **independent, non-overlapping water flows** so parent/main meter and downstream sub-meter consumption is NEVER double-counted. If a user registers a downstream sub-meter whose flow is already captured by a main meter, it MUST be marked `contributes_to_household_total = false` (monitored for individual reading history and per-meter anomaly detection only, excluded from household total consumption, household target variance, and household forecasts). Add/Edit Meter UI must explicitly guide users on this distinction.
4. **Meter Readings (`DEC-009`):** Submit cumulative meter value and reading timestamp; view paginated reading history. Reject negative numbers, future timestamps, and accidental duplicates. When a new cumulative reading is lower than the prior valid cumulative reading on that meter, do NOT compute negative consumption—flag as suspected meter reset/replacement (`quality_status`: `VALID | SUSPECT_RESET | METER_REPLACED | CORRECTED`) and require explicit user-confirmed reset/replacement handling with audit logging. Reset boundaries break usage interval continuity cleanly. Display last-recorded timestamp and measured vs. estimated indicator.
5. **Dashboard:** Total household usage in selected period (summed strictly across active independent meters where `contributes_to_household_total = true`), daily average rate, active household daily target and progress, usage chart (day/week/month matched to actual granularity), prior-period comparison when data suffices, independent `forecast_sufficiency_status` and per-meter `anomaly_baseline_status` / alert rollup (linking to triggering meter evidence), relevant recommendations, last meter reading timestamp, and full loading/empty/error/partial-data states. Sparse intervals must display `estimated` / `average rate`, never fake daily measurements.
6. **Targets & Goals (Household Daily Target Definition — `DEC-014`):** Targets are defined at the **household level** in **canonical liters per day (`target_liters_per_day`)** with an explicit **`effective_date`** evaluated in the household's IANA timezone. Targets compare against **total household consumption summed across active contributing independent meters (`contributes_to_household_total = true`)** (never duplicated per meter and never double-counting sub-meters). Updating a target creates a new effective-dated record so historical periods retain the target active on those dates, and target changes never mutate historical readings or usage deltas. Period target for a multi-day range equals the day-by-day sum of active daily targets.
7. **Analytics & Reports (`DEC-012`):** Date/period filtering, totals, averages, trends, period comparisons, and conditional CSV export (enabled only with household RBAC verification, rate limiting, bounded row/date streaming caps, and CSV formula-injection sanitization) — all aggregated server-side.
8. **Smart Usage Prediction (`forecast_sufficiency_status` — `DEC-014`):** Transparent backend projection (`already_measured_period_liters + measured_daily_avg × remaining_days_in_period`) evaluated across contributing independent household meters. Exposes measured interval count, measured span days, explicit `estimated` marker, and an independent **`forecast_sufficiency_status`** enum (completely decoupled from anomaly detection's 7-interval baseline rule; proposed configurable initial defaults):
   - `INSUFFICIENT`: `< 2` valid usage intervals OR `< 3` measured span days in the active lookback window -> return `projected_total_liters = null` (never fabricate a forecast number).
   - `LOW_CONFIDENCE`: meets non-insufficient minimum but `< 7` measured span days or `< 3` valid intervals -> return projection explicitly labeled `estimated` + `LOW_CONFIDENCE` with measured-day coverage disclosure.
   - `USABLE`: `>= 7` measured span days covering `>= 3` valid usage intervals in the active lookback window -> return projection explicitly labeled `estimated` + `USABLE`.
9. **Anomaly Detection (`anomaly_baseline_status` & Phase 6 Threshold Validation — `DEC-014`):** Explainable statistical baseline computed **per `water_meter`** on the backend, independent of `forecast_sufficiency_status`:
   - Compute usage interval consumption rate (`liters/day`) between consecutive valid cumulative readings on the **same `water_meter`** (reset boundaries excluded; intervals from separate meters are never pooled into one baseline; operates on both main meters and sub-meters individually).
   - Expose per-meter **`anomaly_baseline_status`**:
     - `INSUFFICIENT_BASELINE`: `< 7` valid consecutive historical usage intervals on that meter (since creation or latest confirmed reset boundary) -> comparison inactive; UI displays `X/7 valid intervals` progress rather than implying "Safe / No anomalies".
     - `RESET_PENDING`: latest reading flagged `SUSPECT_RESET` awaiting explicit user confirmation/correction -> anomaly evaluation paused until resolved.
     - `READY`: `>= 7` valid historical usage intervals exist on that meter -> per-meter median baseline active.
   - Trigger an anomaly only when `anomaly_baseline_status = READY` AND the new interval rate exceeds BOTH a configurable relative multiplier (initial baseline: `1.5x` per-meter median) AND a configurable minimum absolute liter-delta threshold (`anomaly_min_absolute_delta_lpd`), subject to consistency/severity rules.
   - **Minimum Absolute Threshold Selection & Validation (Phase 6 Protocol — No Invented Phase 0 Magic Number):** Do NOT invent a hardcoded liter threshold in Phase 0. In Phase 6, select and validate `anomaly_min_absolute_delta_lpd` via documented benchmark test fixtures spanning low-flow, medium-flow, and high-flow residential meters plus noise/jitter scenarios (sensitivity sweep measuring false-positive suppression on low-volume variance vs. true-positive detection on genuine spikes), and persist the test evidence and unit-test matrix in `docs/TESTING.md` and `docs/reports/PHASE_6_REPORT.md`.
   - Persist an immutable evidence snapshot (`household_id`, `meter_id`, baseline median L/day, actual interval L/day, relative & absolute thresholds applied, interval timestamps, trigger reason). UI wording must state **unusual usage / possible anomaly**, never confirmed pipe leak.
10. **Smart Recommendations:** Backend constructs structured usage facts -> deterministic rules engine selects candidate actions -> Groq crafts clear Bahasa Indonesia explanation and prioritization (strictly distinguishing measured facts from general tips; zero fabricated percentages/costs/citations) -> users can mark `helpful`, `not_helpful`, or `completed`. Rules-based fallback operates when Groq is unavailable.
11. **Tirta AI Assistant (Branding Decision Tracked in `DEC-017`):** Indonesian-language water conservation assistant (currently carrying working sub-name **Tirta AI** under the **ZenQua** working product name per Source Spec Section 4.11; keep vs. rename to e.g. *Asisten ZenQua* requires explicit user decision in `DEC-017` before Phase 1 UX copywriting). Backed by minimal aggregated household context and an approved static water-conservation knowledge base. Refuses to fabricate readings, diagnose leaks definitively, or claim state-mutating actions occurred. Any proposed mutation requires explicit user confirmation and a normal backend API call.

### 4.2 Required Screen Inventory (18 Screens — Web & Mobile Parity)
1. Public landing / product introduction
2. Sign in
3. Sign up
4. Password reset
5. Onboarding household
6. Main dashboard
7. Water meters list / detail
8. Add / edit meter
9. Add meter reading
10. Reading history
11. Analytics and reports
12. Goals / targets
13. Alerts / anomalies
14. Recommendations
15. Tirta AI chat *(assistant label subject to `DEC-017`)*
16. Household settings and members
17. Profile / preferences
18. Help / about / privacy

*(Every screen must define loading, empty, error, success, and permission states. Detailed wireframes, curated design references in [`docs/design/REFERENCES.md`](design/REFERENCES.md), and parity mapping belong to Phase 1.)*

---

## 5. Domain Glossary

| Term | Canonical Definition |
|---|---|
| **Household** | The primary multi-tenant workspace representing a home or residential unit. Owns water meters, meter readings, household consumption goals, alerts, recommendations, and chat sessions. Accessed only by authorized `OWNER` and `MEMBER` users. |
| **Water Meter** | A registered measurement device/point belonging to a household (e.g., main meter, garden meter), identified by UUID, name, optional location label, configured source unit (`LITER` or `CUBIC_METER`), active status, and `contributes_to_household_total` flag (`DEC-016`). |
| **Non-Overlapping Flow Aggregation** | MVP rule (`DEC-016`) stipulating that all active meters with `contributes_to_household_total = true` must measure independent, non-overlapping flows so parent/main meters and downstream sub-meters are never double-counted in household totals, targets, or forecasts. Sub-meters set `contributes_to_household_total = false`. |
| **Meter Reading** | A recorded observation of a water meter at a specific timestamp, capturing `raw_value` (`DECIMAL(14,3)`), `raw_unit`, backend-converted `canonical_liters` (`DECIMAL(14,3)`), recording source (`MANUAL`, `CSV`, `IOT`), recorder user ID, and `quality_status`. |
| **Cumulative Reading** | A monotonically non-decreasing running total shown on a standard residential water meter dial (as opposed to an incremental per-event delta). Consumption is derived by subtracting the prior valid cumulative reading from the current valid cumulative reading on the same meter. |
| **Usage Interval** | The calculated water consumption (`delta_liters`) and elapsed duration (`delta_days`) between two consecutive valid cumulative readings on the **same `water_meter`** without an intervening meter reset. Yields an interval average rate (`liters_per_day = delta_liters / delta_days`). |
| **Meter Reset / Replacement** | A boundary event where a new cumulative reading is lower than the prior valid reading due to meter dial rollover or hardware replacement. Must be explicitly confirmed and audited (`METER_REPLACED` / reset boundary); breaks usage interval continuity so negative consumption is never calculated. |
| **Canonical Unit (Liter)** | The standard analytical volume unit across ZenQua (`1 m³ = 1,000 liters`). Raw readings in `m³` or `L` are preserved alongside decimal-safe canonical liter values computed exclusively by one backend domain service. |
| **Household Daily Target** | The effective-dated daily consumption limit (`target_liters_per_day`, canonical liters/day) configured at the **household** level and evaluated in the household's IANA timezone against total consumption summed across active contributing independent meters (`contributes_to_household_total = true`). |
| **Measured vs. Estimated Rate** | A mandatory transparency label distinguishing direct interval measurements from interpolated/averaged values (e.g., spreading a 7-day cumulative reading across calendar days as an `estimated` / `average rate`). |
| **Baseline (Per-Meter)** | The reference normal consumption rate (`liters/day`) computed **individually per `water_meter`** as the statistical **median** of at least **7 valid historical usage intervals** on that meter (reset boundaries excluded). |
| **Anomaly** | A statistically unusual usage interval on a specific `water_meter` (when `anomaly_baseline_status = READY`) whose consumption rate exceeds both the configurable relative multiplier (initial baseline: `1.5x` per-meter median) and the Phase-6 calibrated minimum absolute liter-delta threshold, recorded with an immutable evidence snapshot. Indicates *unusual usage*, NOT confirmed pipe leakage. |
| **Forecast** | A transparent, deterministic projection of consumption for the active period derived from measured daily average usage multiplied by remaining days in the period, explicitly labeled as an estimate alongside `forecast_sufficiency_status` (`projected_total_liters = null` when `INSUFFICIENT`). |
| **`forecast_sufficiency_status`** | Independent backend enum (`INSUFFICIENT` \| `LOW_CONFIDENCE` \| `USABLE`) describing data adequacy for household usage forecasting — strictly decoupled from per-meter anomaly detection's 7-interval requirement. |
| **`anomaly_baseline_status`** | Independent per-meter backend enum (`INSUFFICIENT_BASELINE` \| `RESET_PENDING` \| `READY`) describing whether a specific `water_meter` has the required `>= 7` valid historical intervals (and no unconfirmed reset) to activate statistical anomaly evaluation. |
| **Evidence Snapshot** | Structured JSON metadata stored with each alert or recommendation recording `meter_id`, exact per-meter baseline values, actual values, relative and absolute thresholds applied, time window, and rule triggers used to explain the output. |
| **Platform Parity** | Verified equivalence of business behavior, server-calculated figures, data states, and required user flows between the Next.js Web App and Flutter Mobile App, tracked in `docs/platform-parity.md`. |

---

## 6. Architecture, AI & Green Computing Baseline

### 6.1 High-Level Architecture, Supabase Security & Prisma 7 Baseline
- **Operational Flow:** `Flutter / Next.js -> HTTPS REST API (/api/v1) -> NestJS Modular Monolith (Fastify) -> Prisma 7 (@prisma/adapter-pg + pg.Pool) -> PostgreSQL`
- **Auth & RLS Flow:** `Client -> Supabase Auth (/auth/v1/*) -> JWT -> NestJS JWT/JWKS Verification -> Prisma Interactive Tx -> set_config(app.current_user_id) -> Bootstrap household_members Query -> Verified Role Check -> set_config(app.current_household_id) -> Tenant Queries via Same tx -> Commit/Rollback`
- **AI Flow:** `Client -> NestJS AI Module -> Context Builder (PII-stripped) -> Budget/Quota Guard -> Groq Chat Completions API -> Schema Validation (+1 bounded retry) -> Response / Deterministic Fallback`
- **Supabase PostgreSQL Environment Isolation & Security Hardening Architecture (`DEC-013`, `DEC-018`):**
  1. **Per-Environment Single PostgreSQL Topology (Environment Isolation Proposed in `DEC-018`):** Within any single environment, ZenQua uses **one primary PostgreSQL database** hosted inside that environment's Supabase project (`auth` schema owned by Supabase Auth; `public` application schema owned strictly by the dedicated migration role and managed via explicit Prisma migrations). To avoid data/auth contamination, migration-rehearsal hazards, and shared-secret blast radius, `DEC-018` (`PROPOSED`, pending user approval) recommends **separate Supabase Staging and Production projects** — each with independent Auth and PostgreSQL, sharing the exact same immutable Prisma migration history (`apps/api/prisma/migrations/*`) and zero shared data — plus an isolated local Docker PostgreSQL container for local dev and CI initialized with matching role/RLS separation.
  2. **Official Supabase Data API Disablement (Primary Method):** Disable the Supabase Data API via the official Supabase project configuration (**Data API disabled**, **automatic exposure of new tables disabled**, and **application schemas including `public` not exposed**). Clients consume Supabase Auth endpoints (`/auth/v1/*`) ONLY. Do not assume unverified manual PostgREST empty-schema SQL overrides are universally valid; if any manual PostgREST schema restriction is ever required on a specific deployment tier, verify the exact supported mechanism against current Supabase documentation before applying.
  3. **Revocation & Audit of `anon` / `authenticated` Grants and Role Memberships:** Explicitly execute `REVOKE ALL PRIVILEGES` on existing `public` tables, sequences, and functions (and `USAGE, CREATE` on schema `public`) from `anon` and `authenticated`, paired with `ALTER DEFAULT PRIVILEGES FOR ROLE <migration_role> IN SCHEMA public REVOKE ... FROM anon, authenticated` so future Prisma migrations never re-expose objects. Additionally, audit **effective privileges and role memberships** via PostgreSQL catalogs (`pg_roles`, `pg_auth_members`, `pg_tables`, `information_schema.role_table_grants`, `has_table_privilege` for `anon`, `authenticated`, `PUBLIC`, `zenqua_app_runtime`, and the migration role).
  4. **Migration Role vs. Runtime Role Separation:**
     - **Migration Role** (`zenqua_migrator` / schema owner via `DIRECT_URL`): Runs explicit `prisma migrate deploy` in CI/CD or controlled ops windows; holds DDL ownership; credentials are NEVER deployed to the NestJS runtime.
     - **Runtime Role** (`zenqua_app_runtime` via `DATABASE_URL`): Non-superuser, **non-owner** of all application tables/schemas, explicitly `NOBYPASSRLS`, zero DDL (`NO CREATE/ALTER/DROP/TRUNCATE`), granted least-privilege DML only (`SELECT`, `INSERT`, `UPDATE`, `DELETE` on application tables, `USAGE/SELECT` on sequences; append-only `INSERT`/`SELECT` on `audit_logs`).
  5. **RLS Bypass Restrictions & Fail-Closed Transaction-Scoped RLS Bootstrap Sequence:** Never assume PostgreSQL RLS automatically protects privileged connections — superusers, `BYPASSRLS` roles (including Supabase's built-in `postgres` and `service_role`), and table owners (unless `FORCE ROW LEVEL SECURITY` is set) bypass RLS. All application tables MUST enable BOTH `ENABLE ROW LEVEL SECURITY` and `FORCE ROW LEVEL SECURITY` with zero permissive policies for `anon`/`authenticated`. To eliminate circular RLS bootstrap dependencies (where verifying `household_members` requires an active transaction-local user context before `household_id` can be trusted), every tenant-scoped NestJS request MUST execute this exact fail-closed sequence:
     1. **Verify JWT:** Verify the Supabase Auth JWT (`iss`, `aud`, `exp`, signature, valid UUID `sub`); fail closed (`401`) on any invalid/missing token.
     2. **Begin Prisma Interactive Transaction:** Start `prisma.$transaction` using `zenqua_app_runtime`.
     3. **Set User Bootstrap Context:** Execute parameterized transaction-local `SELECT set_config('app.current_user_id', $1, true)` inside `tx` from the verified JWT subject (`sub`), leaving `app.current_household_id` unset.
     4. **Bootstrap Membership Query Through Same `tx`:** Query `household_members` through the **same transaction-scoped Prisma client `tx`** using a dedicated **user-scoped bootstrap `SELECT` RLS policy** (`user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid`) that exposes ONLY the authenticated user's own membership rows while denying all other users' rows.
     5. **Verify Membership & Role (Fail-Closed):** Confirm an active membership row exists for `(verified_user_id, target_household_id)` with the required role (`OWNER` / `MEMBER`). If missing, inactive, or unauthorized, **immediately abort and roll back `tx`** without setting `app.current_household_id`, and return HTTP `403`/`404`.
     6. **Set Verified Household Context:** Execute parameterized transaction-local `SELECT set_config('app.current_household_id', $1, true)` inside the **same `tx`** strictly from the database-verified membership record (never raw unverified client input).
     7. **Execute All Tenant Queries Through Same `tx`:** Run ALL reads/writes on household-scoped tables through the **same `tx`** under `USING` + `WITH CHECK` RLS policies bound to `NULLIF(current_setting('app.current_household_id', true), '')::uuid`.
     8. **Commit or Roll Back:** Commit on success or roll back on any failure before returning the HTTP response so all transaction-local `set_config(..., true)` settings clear automatically.
     - *Fail-Closed Guarantees:* Unset/empty `app.current_user_id` matches `0` rows on `household_members` and `profiles`; unset/empty `app.current_household_id` matches `0` rows on all household-scoped tables and rejects all writes (`WITH CHECK`); user-only endpoints (`GET /api/v1/me`, `POST /api/v1/households`, listing own households) run inside `tx` with only `app.current_user_id` set. Global `PrismaClient` queries MUST NEVER bypass this transaction-scoped sequence.
  6. **Mandatory Verification Strategy — Four Separated Test Groups (Phases 3 & 7):**
     - **Group A — Six Behavioral Tenant-Scoped RLS Integration Scenarios (as `zenqua_app_runtime`):** (1) **missing tenant context** (unset/empty `set_config` returns `0` rows on reads and rejects writes), (2) **Household A vs. Household B** isolation without SQL `WHERE` filters, (3) **read/write isolation** (`SELECT`/`INSERT`/`UPDATE`/`DELETE` via `USING` + `WITH CHECK`), (4) **transaction rollback** discarding mutations and transaction-local context, (5) **pooled connection reuse** under constrained pool size (`max: 1`) leaking zero residual tenant context across sequential requests, and (6) **concurrent tenant requests** running in parallel for Household A and Household B returning strictly isolated results.
     - **Group B — User-Scoped RLS Bootstrap Policy Tests (as `zenqua_app_runtime`):** (1) `app.current_user_id = User A` with unset `app.current_household_id` reads ONLY User A's `household_members` rows (never User B's, even without `WHERE`), (2) unset `app.current_user_id` returns `0` rows on `household_members`, (3) household-scoped tables (`water_meters`, `meter_readings`, etc.) return `0` rows and reject writes during bootstrap before `app.current_household_id` is set, and (4) targeting Household B as User A fails membership verification inside `tx`, rolls back without setting `app.current_household_id`, and returns `403`/`404`.
     - **Group C — Role Privilege, Ownership & Supabase Data API Permission Checks:** (1) catalog audit (`pg_roles`, `pg_auth_members`, `pg_tables`, `information_schema.role_table_grants`, `has_table_privilege`) proving `zenqua_app_runtime` has `rolsuper = false`, `rolbypassrls = false`, non-ownership, zero DDL, and no privileged group inheritance; (2) direct permission-denied tests executing as `anon` and `authenticated` on every application table/sequence/function; (3) verification that Supabase Data API is disabled and rejects HTTP probes with zero data exposure.
     - **Group D — Cross-Household BOLA/IDOR API Tests:** Authenticate User A (Household A) and target Household B's resources across all scoped `/api/v1/*` endpoints, verifying HTTP `403`/`404` and zero data leakage.
- **Prisma `7.x` Configuration & Persistent NestJS Supabase Connection Compatibility (`DEC-015`):**
  - **Version Pin:** Pin matching stable **Prisma `7.x` GA** (`prisma`, `@prisma/client`, `@prisma/adapter-pg` verified at **`7.10.1`** on 2026-12-08; `engines.node = ^20.19 || ^22.12 || >=24.0`, compatible with local Node `v24.11.1`). Explicitly avoid unpinned `prisma@latest`, which currently resolves to pre-release `8.0.0-rc.40`.
  - **Migration Connection — `DIRECT_URL` (Prisma CLI Migrations Only via `prisma.config.ts`):**
    - Use the **direct PostgreSQL connection on port `5432`** when IPv6 connectivity is available from the migration environment.
    - Use the **Supavisor shared session pooler on port `5432`** as the IPv4-compatible migration alternative when IPv6 routing is unavailable.
    - **NEVER** run Prisma Migrate through the shared transaction pooler (port `6543`), because migrations rely on session state and advisory locks.
  - **Runtime Connection — `DATABASE_URL` (Persistent NestJS Backend via `@prisma/adapter-pg` + `pg.Pool`):**
    - Use actual connection strings obtained from each environment's provisioned Supabase project (do NOT hardcode unverified hostnames or pooler strings).
    - **Default for persistent NestJS hosting:** Use the **direct PostgreSQL connection on port `5432`** when IPv6 connectivity is available from the container host, OR the **Supavisor shared session pooler on port `5432`** on IPv4-only persistent container hosting (preserving session compatibility and prepared statements cleanly with `pg.Pool`).
    - **Optional transaction pooler (port `6543`):** Adopt the **Supavisor shared transaction pooler on port `6543` ONLY after explicit compatibility testing of the exact installed Prisma `7.x` + `@prisma/adapter-pg` (`PrismaPg`) + `node-postgres` (`pg`) stack** against Supabase transaction mode — verifying prepared statements (no `42P05` collisions), connection pool limits (`pg.Pool` `max` tuned to Supabase tier limits), timeouts (`idleTimeoutMillis`, `connectionTimeoutMillis`, graceful `pool.end()`), and interactive transaction + `set_config(..., true)` RLS behavior. Legacy Prisma 5/6 engine URL pool parameters (`connection_limit`, `pool_timeout`) are NOT used.
  - **Configuration File Structure (Prisma 7 Standard):**
    - `apps/api/prisma.config.ts` (`defineConfig`, `env` from `prisma/config`): configures `schema: "prisma/schema.prisma"`, `migrations.path: "prisma/migrations"`, and `datasource.url: env("DIRECT_URL")`.
    - `apps/api/prisma/schema.prisma`: `generator client { provider = "prisma-client", output = "../src/generated/prisma" }` and `datasource db { provider = "postgresql" }` — **NO legacy `url` or `directUrl` attributes inside `schema.prisma`**.

### 6.2 Planned Backend Modules (14)
`auth`, `users`, `households`, `meters`, `readings`, `goals`, `analytics`, `anomalies`, `alerts`, `recommendations`, `ai`, `reports`, `audit`, `health`.

### 6.3 Core Data Entities (12 + Invitations)
`profiles`, `households`, `household_members`, `household_invitations` (tokenized member invite flow), `water_meters`, `meter_readings`, `consumption_goals`, `alerts`, `recommendations`, `chat_sessions`, `chat_messages`, `ai_usage_logs`, `audit_logs`.

### 6.4 Planned Monorepo Layout (Phase 0 Baseline + Phase 1–2 Additions)
```text
d:\smart-water-conservation\
├── apps/                                      # Phase 2+
│   ├── api/                                   # NestJS modular monolith (TypeScript + Fastify + Prisma 7)
│   ├── web/                                   # Next.js App Router web app (TypeScript)
│   └── mobile/                                # Flutter app (Dart + Riverpod + go_router + Dio)
├── packages/                                  # Phase 2+
│   ├── api-contract/                          # OpenAPI spec & generated TypeScript/Dart client contracts
│   ├── design-tokens/                         # Canonical shared design tokens
│   └── config/                                # Shared ESLint/Prettier/TS configs
├── infra/                                     # Phase 2+
│   ├── docker/                                # Local Docker Compose (PostgreSQL + role/RLS init, optional Redis)
│   └── deployment/                            # Staging/Production deployment configs
├── docs/
│   ├── PRD.md                                 # This document (Phase 0)
│   ├── PHASE_STATUS.md                        # Live phase governance & gates (Phase 0)
│   ├── DECISIONS.md                           # Decision log & open blockers/ADR index (Phase 0)
│   ├── design/
│   │   └── REFERENCES.md                      # Phase 1 design reference placeholder (Phase 0)
│   ├── ADR/                                   # Formal Architecture Decision Records (Phase 2+)
│   ├── reports/                               # Persisted Phase 0..9 reports
│   ├── ARCHITECTURE.md                        # Detailed architecture & diagrams (Phase 2+)
│   ├── API.md                                 # REST API contract guide (Phase 3+)
│   ├── platform-parity.md                     # Web/Mobile parity matrix (Phase 1+)
│   ├── SECURITY.md                            # Threat model & controls (Phase 3+/7)
│   ├── RUNBOOK.md                             # Operations, backup, rollback (Phase 8/9)
│   ├── TESTING.md                             # Test strategy & commands (Phase 2+/7)
│   └── GREEN_COMPUTING.md                     # Measured efficiency evidence (Phase 6/7/9)
├── scripts/                                   # Phase 2+
├── .github/workflows/                         # Phase 2+
├── .env.example                               # Phase 2+
├── AGENTS.md                                  # Global agent governance (Phase 0)
├── SKILLS.md                                  # Authoritative skill registry & execution policy (Phase 0)
├── ZenQua_PRD_Master_Prompt_Antigravity.md    # Untouched original input specification
└── README.md                                  # Phase 2+
```

### 6.5 Initial Design Direction & Starter Tokens (Subject to Phase 1 Review)
- **Visual Direction:** *Calm Water Intelligence* — editorial hierarchy, clean data focus, meaningful status colors with mandatory non-color text labels, purposeful motion honoring reduced motion.
- **Starter Tokens:** Primary `#0F766E`, Deep `#123B3A`, Surface `#F5F8F6`, Surface Elevated `#FFFFFF`, Text Primary `#142321`, Text Secondary `#61716D`, Success `#16845B`, Warning `#B7791F`, Danger `#C2413B`, Info `#2563A6`.

### 6.6 Initial Quality & Performance Acceptance Targets
*(These are verification targets to be measured in Phases 7–9, NOT claimed current capabilities.)*

| Area | Target |
|---|---|
| Standard API Read | p95 < 500 ms on staging under documented load profile (up to 100 VUs) |
| Dashboard Aggregate | p95 < 800 ms on staging under documented load profile (up to 100 VUs) |
| Load Test Error Rate | < 1% under documented load profile |
| Web Core Web Vitals | Field targets: LCP <= 2.5 s, INP <= 200 ms, CLS <= 0.1 (p75 where field data exists) |
| Accessibility | Zero critical blockers; WCAG 2.2 AA audit on core flows |
| Security | Zero unmitigated Critical/High findings before launch |
| Automated Tests | 100% test suites passing; critical domain/business logic coverage >= 80% |
| Cross-Platform Parity | All mandatory parity matrix items verified on Web & Mobile |
| AI Resilience | Verified fallback under Groq HTTP 429, timeout, 5xx, invalid JSON, and disabled state |
| Data Isolation | Automated tenant-scoped RLS (`zenqua_app_runtime`) + cross-household BOLA/IDOR API tests proving zero cross-tenant access |

---

## 7. Baseline Assumptions

1. MVP relies on manual meter readings; no physical IoT sensor ingestion exists in MVP.
2. Canonical analytics unit is liters (`1 m³ = 1,000 L`), converted consistently on the backend while preserving raw entered values and source units.
3. One household can have multiple members and multiple water meters; MVP household totals aggregate strictly across active independent non-overlapping meters (`contributes_to_household_total = true`), while anomaly baselines are computed **per meter** across all active meters individually.
4. Primary UI and AI language is Bahasa Indonesia.
5. Groq is invoked strictly server-side and can be disabled without disrupting core non-AI functionality.
6. One PostgreSQL database per environment (proposed separate Supabase Staging and Production projects in `DEC-018` with Prisma `7.x`, disabled Data API, and separated migration/runtime roles; isolated local Docker PostgreSQL for dev/CI) is the sole primary source of truth.
7. Redis is not a primary data store and is introduced only if multi-replica rate limiting/caching requires it.
8. "Production-ready" means verifiable security, testing, deployment, backup, observability, and runbook controls—not unlimited capacity guarantees on free-tier infrastructure.

---

## 8. Initial Risk Register

| ID | Risk | Severity | Impact | Mitigation Strategy |
|---|---|---|---|---|
| **R-01** | Mandatory external skills (`addyosmani/agent-skills`, `pbakaus/impeccable`) not installed | **High** | Violates Source Spec Section 11 and [`SKILLS.md`](../SKILLS.md) mandatory workflow if unaddressed before Phase 1 | Keep Phase 1 blocked until user installs & verifies required skills or approves a formal waiver ADR (`DEC-007`). |
| **R-02** | Windows 11 host cannot compile iOS binaries natively | **High** | Cannot run local `flutter build ios` or iOS Simulator verification in Phase 5 | Use GitHub Actions `macos-latest` CI for `--no-codesign` iOS build validation or record formal platform limitation ADR (`DEC-010`). |
| **R-03** | External service credentials & hosting unprovisioned (GitHub remote, Supabase, Groq, backend host, Vercel) | **High** | Blocks Phases 2 (CI), 3 (Auth/DB), 6 (Groq), and 8 (Staging) | Track provisioning milestones in [`PHASE_STATUS.md`](PHASE_STATUS.md); use local Docker PostgreSQL for local dev/CI once daemon runs. |
| **R-04** | Docker Desktop daemon not running & low free disk space on `C:` (11.51 GB free) | **Medium** | Blocks local PostgreSQL container and risks disk exhaustion from Docker VHDX / Gradle / Android Emulator caches | Start Docker Desktop and verify WSL2 before Phase 2; relocate heavy caches/stores to `D:` (39.35 GB free) where possible. |
| **R-05** | Free-tier Groq rate limits or model deprecations | **Medium** | Chatbot and AI recommendations degraded or unavailable | Externalize `GROQ_MODEL`, verify account limits before Phase 6, enforce per-user/global budgets, handle 429 `Retry-After`, provide deterministic fallback. |
| **R-06** | Inaccurate user meter readings, meter resets, or overlapping parent/sub-meter double-counting | **Medium** | Corrupted deltas, inflated household totals, false anomaly alerts | Enforce strict server validation, preserve raw + canonical values, explicit reset/replacement workflow with audit logs (`DEC-009`), and non-overlapping `contributes_to_household_total` flag (`DEC-016`). |
| **R-07** | Sparse meter readings (< 7 valid intervals per meter) or conflated forecast/anomaly readiness | **Medium** | Unreliable forecast or misleading "safe" anomaly indicator | Separate `forecast_sufficiency_status` from `anomaly_baseline_status` (`DEC-014`), surface explicit `X/7 intervals` progress, calibrate minimum absolute delta in Phase 6 with documented evidence, and seed >= 10 intervals/meter for UAS demo. |
| **R-08** | Cross-platform divergence between Next.js and Flutter | **High** | Conflicting dashboard values or missing features on one client | OpenAPI contract-first API, shared design tokens, server-only calculations, `docs/platform-parity.md`, and cross-platform tests with identical accounts. |
| **R-09** | Cross-household data leakage (BOLA/IDOR), Supabase Data API exposure, or privileged DB role bypassing RLS | **Critical** | Privacy breach across tenant boundaries | Disable Supabase Data API, revoke `anon`/`authenticated` existing & default grants, run NestJS with non-owner `NOBYPASSRLS` role + `FORCE RLS` + transaction-local `set_config(..., true)`, verify via automated RLS + BOLA test suites (`DEC-013`). |
| **R-10** | Aggressive UAS scope (18 screens x 2 platforms + 14 backend modules + AI + QA/Deploy) | **Medium** | Schedule overrun or incomplete polish | Strict 10-phase gating, vertical-slice implementation, explicit non-goals enforcement, and ADR approval for any scope adjustments. |
| **R-11** | Prisma `8.0.0-rc.*` pre-release tag mismatch or Node 24 native dependency friction | **Medium** | Installing unpinned `prisma@latest` pulls `8.0.0-rc.40` against `@prisma/client@7.10.1` | Pin matching stable Prisma `7.x` GA (`7.10.1` + `@prisma/adapter-pg` + `prisma.config.ts`) per `DEC-015` and verify all native packages on Node `v24.11.1` in Phase 2. |
| **R-12** | Unsubstantiated Green Computing claims | **Medium** | Weak academic defensibility in UAS evaluation | Report only measured technical metrics (payload size, query counts, cache hit rates, AI token/call caps); forbid fabricated carbon/energy numbers. |

---

## 9. 10-Phase Roadmap Governance *(Amended by `DEC-025` — 2026-12-09)*

> **Execution Sequence (`DEC-025` Approved Option A):** Phase 6 is split into **Phase 6A** (deterministic Water Intelligence & Reports without Groq — executed **immediately after Phase 3 and before Phase 4** so Web and Mobile connect directly to real analytics, forecast, anomaly, rule-based recommendation, alert, and report APIs with zero mocks) and **Phase 6B** (server-side Groq AI gateway, Tirta AI chat, quotas, fallback, and AI logs — executed **after Phase 5**). Exact sequence: **`Phase 0 -> 1 -> 2 -> 3 -> 6A -> 4 -> 5 -> 6B -> 7 -> 8 -> 9`**.

| Phase | Name | Primary Gate |
|---|---|---|
| **Phase 0** | Product Definition & Repository Reconnaissance | Scope, constraints, environment, skills policy (`SKILLS.md`), architectural clarifications, risks & baseline docs approved; zero feature code written. |
| **Phase 1** | UX Research, Information Architecture & Design System | All 18 screens, user flows, design tokens, `DESIGN.md`, `PRODUCT.md`, curated [`docs/design/REFERENCES.md`](design/REFERENCES.md), assistant brand naming (`DEC-017`), and `docs/platform-parity.md` approved. |
| **Phase 2** | Engineering Foundation & Monorepo | Clean clone setup works; NestJS/Next.js/Flutter skeleton, Prisma `7.x` (`prisma.config.ts` + `@prisma/adapter-pg`), Docker Compose with role separation, `.env.example`, and CI checks pass. |
| **Phase 3** | Backend, Database, Authentication & API Contract | Prisma `7.x` migrations, Supabase JWT/JWKS auth, disabled Data API + revoked grants + non-owner `NOBYPASSRLS` runtime role + `FORCE RLS` tests, BOLA isolation tests, CRUD v1, and OpenAPI spec pass. |
| **Phase 6A** | Water Intelligence Engine & Reports *(No Groq — `DEC-025`)* | Consumption interval calculator, non-overlapping aggregation (`DEC-016`), daily analytics with `Catatan Langsung` vs. `Perkiraan Harian` labeling, forecast with independent `forecast_sufficiency_status` guard, per-meter anomaly detection + immutable Evidence Snapshot + calibrated `anomaly_min_absolute_delta_lpd` (`DEC-014`), deterministic rule-based recommendation candidates, summary report + security-gated CSV export (`DEC-012`), and alerts endpoints verified via OpenAPI + automated tests (zero Groq dependency). |
| **Phase 4** | Web Application (Next.js) | Full Next.js app connected to real Phase 3 + Phase 6A API (no mock sources; Tirta AI surfaces wired to deterministic fallback/placeholder boundary ready for Phase 6B), responsive/a11y, critical E2E tests pass. |
| **Phase 5** | Mobile Application (Flutter) | Full Flutter app matching parity matrix against real Phase 3 + Phase 6A API, server-calculated values, tests & available platform builds pass. |
| **Phase 6B** | Groq AI Gateway, Tirta AI Chat & Sustainable AI *(`DEC-025`)* | Server-side Groq integration (`GROQ_MODEL` env-driven), PII stripping, schema validation, per-user & global daily quotas, 429 `Retry-After`/timeout/5xx/invalid-JSON/disabled fallback tests, `ai_usage_logs`, Screen 18 `"Efisiensi & AI"` quota endpoint (`DEC-023`), and full Tirta AI chat & AI-phrased recommendation integration verified on both Web and Mobile. |
| **Phase 7** | Full QA, Security, Performance & Cross-Platform Parity | Regression, cross-platform parity, load tests, RLS/BOLA/OWASP audit, WCAG 2.2 AA audit pass with zero Critical/High open issues. |
| **Phase 8** | Staging Deployment & Release Candidate | Staging web/API/Supabase PostgreSQL/Auth/Groq live, migrations tested via migration role, smoke tests, observability, and rollback verified. |
| **Phase 9** | Production Launch, Monitoring & UAS Evaluation | Production live + post-deploy smoke tests, monitoring, user guide, technical report, UAS demo script, Green Computing evidence. |
