# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

delegated: Monorepo with Next.js App Router (`16.5.1`, React `19.3.1`, TypeScript) for Web (`apps/web`), Flutter (`3.47.2` / Dart `3.13.2`, Riverpod, `go_router`, Dio) for native Android and iOS (`apps/mobile`), NestJS `12.6.3` modular monolith (TypeScript, Fastify `5`) for the unified `/api/v1` OpenAPI 3.1 REST backend (`apps/api`), Prisma `7.10.1` GA (`@prisma/adapter-pg` + `pg.Pool`, `prisma.config.ts`) over PostgreSQL per environment (separate Supabase Staging and Production projects per `DEC-018`; local Docker PostgreSQL on port `5433` for dev/CI), Supabase Auth asymmetric JWT/JWKS (`jose`), fail-closed transaction-scoped `FORCE ROW LEVEL SECURITY` (`DEC-013`, `DEC-019`, `ADR-005`), and server-side Groq AI gateway (`DEC-002`–`DEC-006`, `DEC-015`, `DEC-018`).

**Current Project Phase (2026-12-09):** Phases 0, 1 (Rev 2), 2, and 3 (Rev 1) are **COMPLETE & APPROVED**. Per approved **`DEC-025` Option A**, the next execution phase is **Phase 6A** (deterministic Water Intelligence Engine, Analytics, Forecasts, Per-Meter Anomalies & Calibration, Rule-Based Recommendations, Reports/CSV, and Alerts — without Groq), followed by **Phase 4** (Next.js Web UI), **Phase 5** (Flutter Mobile UI), and **Phase 6B** (Groq AI Gateway & Tirta AI Chat).

## Users

- **Pemilik Rumah (`OWNER`) — Primary Decision Maker:** Indonesian household head or bill/utility manager tracking residential water consumption via phone next to the meter and via laptop/desktop browser for monthly review. Needs quick meter logging (`L` or `m³`), clear progress against a household daily liter target, transparent early signals of unusual consumption, printable/exportable monthly reports, and safe household member management.
- **Anggota Keluarga (`MEMBER`) — Routine Contributor:** Family member or housemate who logs periodic meter readings from mobile, checks daily household progress, reads actionable Bahasa Indonesia water-saving advice, and asks Tirta AI questions within household scope, without modifying household targets, settings, or member permissions.
- **Operator Demo UAS (Isolated Staging Role Only):** Runs seeded UAS demonstrations strictly in Staging (`DEC-021` proposed; seed script hard-restricted to `APP_ENV=local|staging` with `>= 10` valid intervals per meter per `R-07`) with zero implicit backdoor access to private user households.

## Product Purpose

ZenQua (*Smart Water Conservation* — UAS *Green Computing and Sustainable AI*) makes residential water usage measurable, understandable, and actionable across Web and Mobile from one authoritative backend. Households often read their water meter infrequently, noticing abnormal spikes only when an inflated monthly bill arrives. ZenQua turns periodic manual cumulative meter readings into transparent daily rates, household target tracking, honest data-sufficiency forecasts, per-meter unusual-usage alerts, and grounded Bahasa Indonesia conservation guidance via Tirta AI — without fabricating measurements, leak diagnoses, or unverified carbon claims.

Success means:
1. A new user completes onboarding, registers an independent **`Meteran Utama`**, submits readings in `L` or `m³`, and immediately sees accurate, honestly labeled metrics (**`Catatan Langsung`** vs. **`Perkiraan Harian`** per [`docs/design/UX_COPY_GUIDELINES.md`](docs/design/UX_COPY_GUIDELINES.md)).
2. Web (Next.js) and Mobile (Flutter iOS/Android) display identical server-calculated totals, targets, forecasts, and anomaly states for the same account and date range.
3. Core water monitoring, analytics, reports, goals, alerts, and rule-based advice remain 100% functional even when Groq AI is rate-limited, unreachable, or disabled.
4. Every efficiency claim is backed by verifiable technical metrics (payload size, query bounds, caching, AI token/call limits — surfaced transparently in the Screen 18 **`Efisiensi & AI`** panel per `DEC-023` Option A).

## Positioning

Unlike generic water-tip blogs or hardware-dependent IoT dashboards, ZenQua delivers **auditable, hardware-free residential water intelligence** built on three mechanisms that a generic template or AI-wrapper cannot truthfully replicate:
1. **Strict Calculation & Unit Honesty:** Preserves raw entered readings (`L` / `m³`) alongside decimal-safe canonical liters (`1 m³ = 1,000 L`, `DEC-009`), never computes negative usage on meter rollovers/replacements (requiring explicit **`Meteran Baru / Kembali ke Nol`** confirmation with audit logging), prevents double-counting via **`Meteran Utama`** vs. **`Meteran Tambahan`** (`contributes_to_household_total`, `DEC-016`), and visibly separates **`Catatan Langsung`** (direct measurements) from **`Perkiraan Harian`** (multi-day average rates).
2. **Decoupled Analytical Readiness (`DEC-014`):** Keeps household `forecast_sufficiency_status` (**`Perkiraan Belum Tersedia`** with `—` | **`Perkiraan Awal`** | **`Perkiraan Bulan Ini`**) strictly independent from per-meter `anomaly_baseline_status` (**`Pola normal: X dari 7 catatan`** | **`Perlu Konfirmasi Meteran`** | **`Pemantauan Aktif`**). Never shows a false "Aman" badge during cold start and never diagnoses a confirmed pipe leak (`pipa bocor`), framing alerts strictly as **`Pemakaian tidak biasa (kemungkinan anomali)`** backed by an immutable **`Rincian Perbandingan`** (Evidence Snapshot).
3. **Bounded, PII-Stripped, Fallback-Resilient Sustainable AI (`DEC-004`, `DEC-025`):** Calls Groq strictly from NestJS (Phase 6B) with PII removed, schema validation, rate/daily budgets, and full deterministic **`Saran praktis (tanpa AI)`** fallback — ensuring AI enriches comprehension in Bahasa Indonesia without owning arithmetic or becoming a single point of failure.

## Operating Context

- **Physical usage scenes:** (a) Standing outdoors or in a semi-lit utility porch next to a physical PDAM/residential water meter dial, entering **`Angka di Meteran Air`** one-handed on a smartphone; (b) Reviewing **`Laporan Pemakaian Air`**, adjusting daily targets, managing **`Rumah & Anggota`**, or printing/exporting a summary report from a desktop/laptop browser; (c) Academic UAS live evaluation demonstrating cross-platform parity, security isolation, AI fallback resilience, and Green Computing discipline.
- **Primary language:** Plain, everyday Bahasa Indonesia across all UI copy following the single authoritative glossary in [`docs/design/UX_COPY_GUIDELINES.md`](docs/design/UX_COPY_GUIDELINES.md) (technical codes/identifiers remain English strictly inside backend code, APIs, and engineering docs).
- **Data cadence:** Manual periodic cumulative meter readings (typically every 1–7 days; sparse readings are normal and expected). No physical IoT sensors or utility billing APIs exist in MVP.

## Capabilities and Constraints

### Core Confirmed Capabilities (Reconciled with `docs/PRD.md` & `docs/DECISIONS.md`)
- 18 core screens across Web (Next.js) and Mobile (Flutter iOS & Android): Landing, Sign In, Sign Up, Password Reset, Onboarding, Dashboard (`Ringkasan Air Rumah`), Water Meters (`Meteran Air Rumah`), Add/Edit Meter, Add Meter Reading (`Catat Angka Meteran`), Reading History (`Riwayat Catatan Meteran`), Analytics & Reports (`Laporan Pemakaian Air` with **`Cetak / Simpan PDF`** and security-gated **`Unduh Tabel (CSV)`** per `DEC-012`), Goals/Targets (`Target Harian Rumah` effective-dated in household timezone per `DEC-014`), Alerts (`Peringatan Pemakaian` with per-meter `>= 7` valid intervals + immutable **`Rincian Perbandingan`**), Recommendations (`Saran Hemat Air`), Tirta AI Chat (`Tanya Tirta AI`), Household & Members (`Rumah & Anggota` with mandatory **`[DEMO MODE — Email Not Sent]`** when SMTP is unconfigured), Profile & Preferences (`Profil & Pengaturan` with **`Hemat Baterai`** toggle; light-only MVP per `DEC-022` Option A), and Help/Privacy (`Bantuan & Privasi` including the compact **`Efisiensi & AI`** technical metrics panel per `DEC-023` Option A).
- Single NestJS `/api/v1` OpenAPI 3.1 contract (`ADR-002`, `ADR-005`); fail-closed 8-step transaction-scoped RLS bootstrap (`DEC-013`, `DEC-019`) with disabled Supabase Data API, non-owner `NOBYPASSRLS` runtime role, and `ENABLE` + `FORCE ROW LEVEL SECURITY` on all 13 tables; zero direct DB access from clients.

### Impeccable Cross-Platform & Flutter Support Verification (per `SKILLS.md` Section 4.2)
Inspected directly in `.agent/skills/impeccable/SKILL.md` (`v4.13.2`, launcher `0.1.36`) and its `reference/*.md` files on 2026-12-08:
1. **What Impeccable supports for Flutter:** `reference/ios.md`, `reference/android.md`, `reference/audit.native.md`, and `reference/adapt.native.md` explicitly list **Flutter** (shipping to Apple and Android hardware) as a supported native framework for source-level qualitative UX critique (`critique` Assessment A), native code-level audit (`audit.native.md` across Accessibility, Performance, Appearance & Theming, Platform Conformance, Adaptivity), and responsive/platform adaptation (`adapt.native.md`).
2. **Limitation 1 — No automated detector or browser overlay for Flutter:** `impeccable detect`, `impeccable live`, `impeccable shot`, and `impeccable first-viewport` inspect web markup/CSS in a browser only (`audit.native.md` line 3, `critique.md` line 33). Running `impeccable detect` against Flutter Dart source yields empty output that MUST NOT be reported as clean. Phase 5 Flutter verification must combine Impeccable native Assessment A / `audit.native.md` with `flutter analyze`, `flutter test`, Flutter DevTools, and Android Emulator (`adb screencap`).
3. **Limitation 2 — Single `## Platform` value in monorepo root `PRODUCT.md`:** `impeccable:product-schema 1` accepts only one bare value (`web`, `ios`, `android`, or `adaptive`). Root `PRODUCT.md` is set to `web` so web tooling (`detect`, `critique`, `document`) runs cleanly in Phases 1 & 4. In Phase 5, `apps/mobile/PRODUCT.md` (child app context per `reference/init.md` line 7) declares `## Platform: adaptive` so Impeccable automatically loads `ios.md` and `android.md` for Flutter tasks.
4. **Limitation 3 — Local iOS simulator capture unavailable on Windows 11:** `reference/ios.md` specifies macOS `xcrun simctl` simulator captures, which cannot execute locally on Windows 11 (`R-02`). Mitigated via approved `DEC-010` Option A (GitHub Actions `macos-latest` `flutter build ios --no-codesign`) plus official Apple HIG (`DEC-008`) compliance review.
5. **Limitation 4 — Native dark-mode expectation vs. approved MVP scope (`DEC-022` Approved Option A):** Both `reference/ios.md` and `reference/android.md` expect first-class dark appearance; **`DEC-022` Option A** explicitly approves shipping a single WCAG 2.2 AA light theme in MVP while preserving semantic token readiness (`themes.light` + reserved `themes.dark` in `tokens.json`). Phase 5 native audits record this as an approved MVP scope boundary.

### Decision Registry Sync & Explicit Non-Goals (`docs/DECISIONS.md`)
- **Non-Goals (Locked in `docs/PRD.md` Section 2.4):** No physical IoT sensors/MQTT, no hierarchical parent-child meter subtraction trees, no PDAM billing/payments, no spatial pipe maps, no confirmed pipe-leak diagnosis, no untrained ML claims, no premature microservices, and no fabricated kWh/CO2/carbon savings figures.
- **Locked / Approved Decisions (`docs/DECISIONS.md` Sections 1–2):** `DEC-001`–`DEC-006` (locked), `DEC-007` (resolved), `DEC-008`, `DEC-009`, `DEC-010` (Option A), `DEC-012`, `DEC-013`, `DEC-014`, `DEC-015`, `DEC-016`, `DEC-017` (Option A), `DEC-018` (Option A), `DEC-019`, `DEC-020`, `DEC-022` (Option A — light-only MVP, dark-mode token-ready), `DEC-023` (Option A — **`Efisiensi & AI`** panel on Screen 18), `DEC-024` (Option A amended — shader **`<= 8 KB` gzipped**, measured `7.62 KB`, official toggle **`Hemat Baterai`**), and `DEC-025` (Option A — Phase 6A before Phase 4; Phase 6B after Phase 5).
- **Remaining Open / Proposed Decisions (Do Not Self-Approve):** `DEC-021` (`PROPOSED` — UAS demo location; seed script strictly capped to `APP_ENV=local|staging`, refused in `production`) and `DEC-011` (`OPEN` — external service provisioning for GitHub remote, Supabase Staging/Production, Custom SMTP, Groq, hosting).

## Brand Commitments

- **Product Working Name:** `ZenQua` *(temporary working name; trademark/domain availability unverified — `DEC-001`)*.
- **Conversational Assistant Working Name:** `Tirta AI` *(approved Option A under `ZenQua` in `DEC-017`; temporary working sub-name)*.
- **Voice & Tone:** Calm, factual, encouraging, plain Bahasa Indonesia per the single authoritative glossary in [`docs/design/UX_COPY_GUIDELINES.md`](docs/design/UX_COPY_GUIDELINES.md). Never alarmist, never lecturing, never claiming certainty beyond backend evidence. Uses **`Pemakaian tidak biasa (kemungkinan anomali)`** instead of `"pipa bocor"`.
- **Binding Aesthetic Direction (from approved `docs/PRD.md` Section 6.5 & `DEC-024` Option A Amended):** *Calm Water Intelligence* — combining a mode-scoped photorealistic underwater atmosphere on Persuade/Entry surfaces (Screen 1 Landing & Screens 2–4 Auth: single-pass WebGL2 / Flutter `FragmentProgram` calibrated to `underwater.avif` featuring glossy Snell-refracted ocean surface waves, feathered volumetric god rays, receding coral-sand seabed with Voronoi caustics + RGB dispersion, and interactive pointer/touch refraction ripples bounded at **`<= 8 KB` gzipped** [measured `7.62 KB`], `<= 30 FPS`, `dpr <= 1.5`, auto-pause, and official **`Hemat Baterai`** toggle) + Luminous Light Apple HIG-compliant **Liquid Glass** (`alpha 0.58–0.66`, `5.78:1–16.06:1` WCAG AA/AAA) strictly on the floating Navigation & Control layer, while preserving the daylight-readable mineral-teal solid ledger (`#0F766E`, `#123B3A`, `#F5F8F6`, `#FFFFFF`, `#142321` + WCAG 2.2 AA contrast revisions) across all Operate content cards, charts, tables, and forms ([`DESIGN.md`](DESIGN.md), [`docs/design/tokens.json`](docs/design/tokens.json)).

## Evidence on Hand

- Operative approved PRD & risk register: [`docs/PRD.md`](docs/PRD.md)
- Decision log & formal ADR registry (`ADR-001`–`ADR-005`): [`docs/DECISIONS.md`](docs/DECISIONS.md)
- Single authoritative plain-language UI glossary & shared catalog proposal: [`docs/design/UX_COPY_GUIDELINES.md`](docs/design/UX_COPY_GUIDELINES.md)
- Live-verified design reference library (8 browser-inspected references): [`docs/design/REFERENCES.md`](docs/design/REFERENCES.md)
- Verified WCAG 2.2 AA token audit & canonical tokens: [`docs/design/tokens.json`](docs/design/tokens.json) · [`packages/design-tokens/tokens.json`](packages/design-tokens/tokens.json)
- **Explicit Absences (MUST NOT be fabricated in UI copy or previews):** No real user testimonials, no customer logos, no production benchmark numbers, no live IoT sensor telemetry, no water tariff/rupiah cost calculations unless user-configured post-MVP, and no unverified CO2/energy savings figures. All figures shown in Phase 1 static previews are explicitly labeled synthetic example data (`Data contoh`).

## Product Principles

1. **Honesty Over Decoration:** Distinguish **`Catatan Langsung`** from **`Perkiraan Harian`**, show **`Pola normal: X dari 7 catatan`** cold-start progress candidly, and return `—` (`null`) for **`Perkiraan Belum Tersedia`** rather than inventing plausible-looking numbers.
2. **One Truth Across Platforms, Native Craft Per Platform:** Web (Next.js) and Mobile (Flutter iOS/Android) share identical server math, states, and single-glossary semantics, while respecting each OS's native navigation, controls, typography scaling, and touch ergonomics.
3. **Calm Clarity Under Real-World Conditions:** Make logging **`Angka di Meteran Air`** beside a sunlit or dimly lit porch meter effortless in under 30 seconds; keep dashboards scannable with restrained color and crisp numerical hierarchy.
4. **Resilience Without AI Dependency:** Every core workflow succeeds deterministically when Groq is unavailable; AI is strictly an additive Bahasa Indonesia explainer bounded by privacy and resource caps.
5. **Measurable Green Computing:** Keep interfaces, assets, queries, and payloads lean — single-pass **`<= 8 KB` gzipped** (measured `7.62 KB`) underwater shader scoped strictly to Landing/Auth with `<= 30 FPS`, `dpr <= 1.5`, auto-pause off-screen/hidden tab, and instant **`Hemat Baterai`** fallback (zero `three`/R3F bloat, zero decorative video, zero external font CDNs, zero unverified environmental claims).

## Accessibility & Inclusion

- **Target Standard:** WCAG 2.2 AA across all core Web and Mobile flows.
- **Contrast Floor:** `>= 4.5:1` for normal text across canvas (`#F5F8F6`), elevated (`#FFFFFF`), tinted status badges, and Luminous Light Liquid Glass surfaces (`5.78:1`–`16.06:1`); `>= 3.0:1` for large text, focus rings, input outlines, and chart marks.
- **Non-Color Semantics:** Every status indicator (on-target, approaching limit, unusual usage/anomaly, insufficient baseline, reset pending, daily estimate, demo mode, AI fallback) MUST include an explicit Bahasa Indonesia text label from [`docs/design/UX_COPY_GUIDELINES.md`](docs/design/UX_COPY_GUIDELINES.md) plus an icon or visual pattern (solid vs. hatched/dashed).
- **Platform Accessibility:** Full keyboard navigation and visible focus rings on Web (`>= 44px` comfortable target, strictly `>= 24x24px` SC 2.5.8 floor); VoiceOver + Dynamic Type + `44x44 pt` minimum targets on iOS (Apple HIG); TalkBack + `sp` scaling + `48x48 dp` minimum targets with `8dp` spacing on Android (Material 3); mandatory `prefers-reduced-motion`, `prefers-reduced-transparency`, and **`Hemat Baterai`** support.
