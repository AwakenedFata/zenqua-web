# Phase 4 Report — Web Application (Next.js 16.5 App Router)

## A. Metadata

- **Phase:** Phase 4 — Web Application (Next.js)
- **Objective:** Build the complete, responsive, WCAG 2.2 AA-oriented, Green Computing-disciplined 18-screen ZenQua Web Application (`apps/web`) plus the shared Bahasa Indonesia single-glossary package (`packages/copy-catalog`), wired end-to-end against all 38 live Phase 3 + Phase 6A `/api/v1` endpoints with zero mock production paths.
- **Status:** **COMPLETE — PENDING USER APPROVAL**
- **Git Branch / Commit:** `main` (unborn — 0 commits; no remote configured)
- **Date:** 2026-12-09
- **Approved Scope Basis:** [`docs/PRD.md`](../PRD.md) Section 4.2, [`DESIGN.md`](../../DESIGN.md), [`docs/design/UX_ARCHITECTURE.md`](../design/UX_ARCHITECTURE.md), [`docs/design/UX_COPY_GUIDELINES.md`](../design/UX_COPY_GUIDELINES.md), `DEC-009`, `DEC-012`, `DEC-014`, `DEC-016`, `DEC-017`, `DEC-022` (Option A), `DEC-023` (Option A), `DEC-024` (Amended: `<= 8 KB` gzipped shader, `"Hemat Baterai"`), and `DEC-025` (Option A).

---

## B. Summary of Completed vs. Planned / Deferred Scope

### Completed in Phase 4
1. **Shared Single-Glossary Copy Catalog (`packages/copy-catalog`, `@zenqua/copy-catalog`):**
   - Canonical JSON (`packages/copy-catalog/id.json` ready for Flutter in Phase 5) paired with strict TypeScript `COPY_CATALOG_ID` and `t(key, params?)` helper (`packages/copy-catalog/src/index.ts`).
   - Automated unit test (`packages/copy-catalog/src/index.test.ts`) verifying 100% JSON-to-TS equality and zero forbidden developer jargon or retired copy variants across every string.
2. **Typed Web Foundation (`apps/web/src/lib/`):**
   - `env.ts`: strict public env normalization (`NEXT_PUBLIC_API_BASE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `supabaseConfigured` flag).
   - `supabase-auth.ts`: lean Supabase GoTrue Auth-only client calling strictly `/auth/v1/*` via native `fetch` — zero `@supabase/supabase-js` PostgREST/Data API bundle code (`DEC-013`).
   - `api-client.ts`: complete typed REST client (`ZenQuaApiClient`) covering all 38 Phase 3 + Phase 6A `/api/v1` endpoints, `Bearer` JWT attachment, `downloadReportCsv()` with `429 Retry-After` parsing, and plain-Indonesian error mapping (`mapApiErrorToIndonesian`).
   - `auth-context.tsx`: React 19 Compiler-clean `AuthProvider` using `useSyncExternalStore` for global **`Hemat Baterai`** persistence (`localStorage` + `prefers-reduced-motion` + `body.power-saver`), session refresh, `/me` bootstrap, and active household switching.
   - `format.ts`: Indonesian locale (`id-ID`) number/unit/date/timezone formatters and decimal-safe `m³ <-> L` display preview (`computeCanonicalPreviewLiters`; server remains authoritative per `DEC-009`).
3. **Design System, Photorealistic Underwater Engine & Shared UI (`apps/web/src/`):**
   - `app/globals.css`: semantic CSS strictly grounded in `@zenqua/design-tokens/tokens.css` (`4.7 KB` gzipped total CSS, zero external CSS frameworks/CDNs/webfonts), Luminous Light Apple Liquid Glass strictly on floating Landing/Auth/topbar chrome with `@supports` / `prefers-reduced-transparency` / `body.power-saver` opaque fallbacks, stacked mobile table cards `< 640px`, and A4 `@media print` stylesheet for Screen 11.
   - `components/underwater/water-shader.ts` & `UnderwaterBackdrop.tsx`: single-pass raw WebGL2 GLSL shader calibrated to `underwater.avif`, measured **`5,598 B` (`5.47 KB`) gzipped** (`<= 8 KB` budget per `DEC-024` amended), `<= 30 FPS`, `dpr <= 1.5`, auto-pause offscreen/hidden tab, interactive pointer wake & click ripples, strictly scoped to Landing & Auth only.
   - `components/shell/AppShell.tsx`: fixed `248px` desktop sidebar, floating Daylight Liquid Glass top bar, household switcher, **`Hemat Baterai`** button, **`Catat Meteran`** CTA, mobile `< 1024px` drawer, skip-to-content link, and error-safe auth/onboarding routing.
   - `components/charts/HydrologicalChart.tsx`: zero-dependency inline SVG chart distinguishing solid `#0F766E` **`Catatan Langsung`** vs. diagonal-hatched `#3B6E8C` **`Perkiraan Harian`**, dashed `#123B3A` `Target harian` waterline, anomaly ring, and keyboard-accessible `<details>` data table.
   - `components/ui/{Icons,StatusBadge,BaselineProgressBar,StateViews}.tsx`: non-color icon+text badges, 7-segment `Pola normal: X dari 7 catatan` progress bar, skeleton/empty/error/permission states.
4. **All 18 PRD Screens Implemented (`22` Built Next.js Routes):**
   - Screen 1 (`/`): underwater WebGL2 hero, Luminous Light Liquid Glass nav & hero, `Hemat Baterai` toggle, `Data contoh` preview card, solid daylight `Catat -> Pahami -> Hemat` section, UAS footer.
   - Screens 2–4 (`/auth/sign-in`, `/auth/sign-up`, `/auth/reset-password`, `/auth/update-password`): calm underwater backdrop with solid `#FFFFFF` WCAG 2.2 AA forms and live `/auth/v1/*` integration.
   - Screen 5 (`/onboarding`): 3-step guided setup (`1. Nama Rumah`, `2. Target Harian` skippable, `3. Meteran Pertama` + optional initial reading) + `"Punya Kode Undangan?"` tab with `?invite=` URL prefill.
   - Screen 6 (`/dashboard`): asymmetric 8+4 grid, live `GET /dashboard?period=`, KPI strip, independent `Perkiraan Bulan Ini`, `HydrologicalChart`, per-meter `Pemantauan Pola Normal`, active alert banner, Top 2 `Saran Hemat Air`, quick `Tanya Tirta AI` card.
   - Screens 7–8 (`/meters`, `/meters/[meterId]`, `/meters/new`, `/meters/[meterId]/edit`): `Meteran Utama` vs. `Meteran Tambahan` separation (`DEC-016`), explicit radio question, `sourceUnit` lock once readings exist, `OWNER` status toggle & `MEMBER` read-only notice.
   - Screen 9 (`/readings/new`): `Angka di Meteran Air` tabular input, previous reading strip, live `Total (Liter)` preview, explicit **`Meteran Baru / Kembali ke Nol`** reset confirmation dialog on `422 RESET_CONFIRMATION_REQUIRED` (`DEC-009`), receipt with `anomalyEvaluation` & `triggeredAlert`.
   - Screen 10 (`/readings`): filterable paginated `Riwayat Catatan Meteran` (20/page), reset boundary dividers, audited inline correction (`PATCH`), `OWNER` delete (`DELETE`), mobile stacked cards.
   - Screen 11 (`/analytics`): period/custom-range & meter filters, `HydrologicalChart`, prior-period comparison, per-meter breakdown, `@media print` A4 **`Cetak / Simpan PDF`**, and live **`Unduh Tabel (CSV)`** (`DEC-012` with `429 Retry-After` handling).
   - Screen 12 (`/goals`): active effective-dated household daily target, `OWNER` creation form, `MEMBER` read-only notice, immutable history table (`DEC-014`).
   - Screen 13 (`/alerts`): per-meter readiness strip, filters, **`Pemakaian Lebih Tinggi dari Biasanya`** · **`Pemakaian tidak biasa (kemungkinan anomali)`**, non-diagnostic notice, expandable **`Rincian Perbandingan`** (`evidenceSnapshot`), status updates (`PATCH /alerts/:aid`).
   - Screen 14 (`/recommendations`): **`Saran praktis (tanpa AI)`** transparency strip + cache indicator, `Perbarui Saran` (`POST /refresh`), `Dari Catatan Rumah Anda` vs. `Langkah Mudah Dicoba`, `Membantu` / `Kurang Cocok` / `Tandai Selesai` feedback, `Sudah Diterapkan` tab.
   - Screen 15 (`/assistant`): **`Tanya Tirta AI`** honest Phase 6A deterministic boundary (`DEC-025`) with privacy banner (`Privasi terjaga: nama, email, dan alamat tidak dikirim ke AI.`), zero fake LLM responses, and direct links to Recommendations, Alerts, and Reports.
   - Screen 16 (`/settings/household`): household profile (`OWNER` edit / `MEMBER` read-only), members list (`Pemilik Rumah` / `Anggota Keluarga`, sole-owner guard), invitations displaying mandatory **`[DEMO MODE — Email Not Sent]`** (`DEC-012`) + one-time copyable link/code & revoke, and `OWNER` audit logs table.
   - Screen 17 (`/settings/profile`): `Nama Tampilan`, `Satuan Ringkasan Pilihan`, global **`Hemat Baterai (Kurangi Efek Air & Kaca)`** toggle, household switcher, light-only MVP note (`DEC-022`), sign out.
   - Screen 18 (`/help`): 68ch `Read` mode guide accessible to both authenticated users and public Landing visitors + approved **`Efisiensi & AI`** technical transparency panel (`DEC-023` Option A — zero fabricated kWh/CO2 claims).

### Deferred by Approved Phase Plan (Not Part of Phase 4)
- **Flutter Mobile UI (18 screens):** Phase 5.
- **Live Groq-backed `Tirta AI` chat, AI recommendation phrasing & live AI quota endpoint:** Phase 6B (`DEC-025`).
- **Automated axe-core/Lighthouse CWV & cross-platform Web vs. Mobile identical-account parity suite:** Phase 7.
- **Live Supabase Staging Auth/SMTP E2E (Sign Up confirmation email & Password Reset email):** Awaiting Staging `.env` provisioning (`DEC-011`, `DEC-018`, `DEC-020`).

---

## C. Files Created or Changed

### New Package (`packages/copy-catalog`)
- [`packages/copy-catalog/package.json`](../../packages/copy-catalog/package.json), [`tsconfig.json`](../../packages/copy-catalog/tsconfig.json), [`tsconfig.build.json`](../../packages/copy-catalog/tsconfig.build.json), [`vitest.config.ts`](../../packages/copy-catalog/vitest.config.ts)
- [`packages/copy-catalog/id.json`](../../packages/copy-catalog/id.json)
- [`packages/copy-catalog/src/index.ts`](../../packages/copy-catalog/src/index.ts), [`src/index.test.ts`](../../packages/copy-catalog/src/index.test.ts)

### Web Application (`apps/web`)
- Config & Metadata: [`apps/web/package.json`](../../apps/web/package.json), [`apps/web/next.config.ts`](../../apps/web/next.config.ts), [`apps/web/src/app/layout.tsx`](../../apps/web/src/app/layout.tsx), [`apps/web/src/app/providers.tsx`](../../apps/web/src/app/providers.tsx), [`apps/web/src/app/icon.svg`](../../apps/web/src/app/icon.svg), [`apps/web/src/app/globals.css`](../../apps/web/src/app/globals.css)
- Core Client Libs & Tests: [`apps/web/src/lib/env.ts`](../../apps/web/src/lib/env.ts), [`supabase-auth.ts`](../../apps/web/src/lib/supabase-auth.ts), [`api-client.ts`](../../apps/web/src/lib/api-client.ts), [`api-client.test.ts`](../../apps/web/src/lib/api-client.test.ts), [`auth-context.tsx`](../../apps/web/src/lib/auth-context.tsx), [`format.ts`](../../apps/web/src/lib/format.ts), [`format.test.ts`](../../apps/web/src/lib/format.test.ts)
- Components & Shader: [`apps/web/src/components/LandingView.tsx`](../../apps/web/src/components/LandingView.tsx), [`underwater/water-shader.ts`](../../apps/web/src/components/underwater/water-shader.ts), [`underwater/water-shader.test.ts`](../../apps/web/src/components/underwater/water-shader.test.ts), [`underwater/UnderwaterBackdrop.tsx`](../../apps/web/src/components/underwater/UnderwaterBackdrop.tsx), [`auth/AuthChrome.tsx`](../../apps/web/src/components/auth/AuthChrome.tsx), [`shell/AppShell.tsx`](../../apps/web/src/components/shell/AppShell.tsx), [`charts/HydrologicalChart.tsx`](../../apps/web/src/components/charts/HydrologicalChart.tsx), [`ui/Icons.tsx`](../../apps/web/src/components/ui/Icons.tsx), [`ui/StatusBadge.tsx`](../../apps/web/src/components/ui/StatusBadge.tsx), [`ui/BaselineProgressBar.tsx`](../../apps/web/src/components/ui/BaselineProgressBar.tsx), [`ui/StateViews.tsx`](../../apps/web/src/components/ui/StateViews.tsx)
- 18-Screen Next.js App Router Pages:
  - [`apps/web/src/app/page.tsx`](../../apps/web/src/app/page.tsx) (Screen 1)
  - [`apps/web/src/app/auth/sign-in/page.tsx`](../../apps/web/src/app/auth/sign-in/page.tsx) (Screen 2), [`sign-up/page.tsx`](../../apps/web/src/app/auth/sign-up/page.tsx) (Screen 3), [`reset-password/page.tsx`](../../apps/web/src/app/auth/reset-password/page.tsx) & [`update-password/page.tsx`](../../apps/web/src/app/auth/update-password/page.tsx) (Screen 4)
  - [`apps/web/src/app/onboarding/page.tsx`](../../apps/web/src/app/onboarding/page.tsx) (Screen 5)
  - [`apps/web/src/app/dashboard/page.tsx`](../../apps/web/src/app/dashboard/page.tsx) (Screen 6)
  - [`apps/web/src/app/meters/page.tsx`](../../apps/web/src/app/meters/page.tsx) & [`meters/[meterId]/page.tsx`](../../apps/web/src/app/meters/%5BmeterId%5D/page.tsx) (Screen 7)
  - [`apps/web/src/app/meters/new/page.tsx`](../../apps/web/src/app/meters/new/page.tsx) & [`meters/[meterId]/edit/page.tsx`](../../apps/web/src/app/meters/%5BmeterId%5D/edit/page.tsx) (Screen 8)
  - [`apps/web/src/app/readings/new/page.tsx`](../../apps/web/src/app/readings/new/page.tsx) (Screen 9)
  - [`apps/web/src/app/readings/page.tsx`](../../apps/web/src/app/readings/page.tsx) (Screen 10)
  - [`apps/web/src/app/analytics/page.tsx`](../../apps/web/src/app/analytics/page.tsx) (Screen 11)
  - [`apps/web/src/app/goals/page.tsx`](../../apps/web/src/app/goals/page.tsx) (Screen 12)
  - [`apps/web/src/app/alerts/page.tsx`](../../apps/web/src/app/alerts/page.tsx) (Screen 13)
  - [`apps/web/src/app/recommendations/page.tsx`](../../apps/web/src/app/recommendations/page.tsx) (Screen 14)
  - [`apps/web/src/app/assistant/page.tsx`](../../apps/web/src/app/assistant/page.tsx) (Screen 15)
  - [`apps/web/src/app/settings/household/page.tsx`](../../apps/web/src/app/settings/household/page.tsx) (Screen 16)
  - [`apps/web/src/app/settings/profile/page.tsx`](../../apps/web/src/app/settings/profile/page.tsx) (Screen 17)
  - [`apps/web/src/app/help/page.tsx`](../../apps/web/src/app/help/page.tsx) (Screen 18)

### Documentation & Lockfile Sync
- [`pnpm-lock.yaml`](../../pnpm-lock.yaml) (workspace link for `@zenqua/copy-catalog`; zero new external npm dependencies added)
- [`docs/platform-parity.md`](../platform-parity.md), [`docs/TESTING.md`](../TESTING.md), [`docs/PHASE_STATUS.md`](../PHASE_STATUS.md), [`docs/reports/PHASE_6A_REPORT.md`](PHASE_6A_REPORT.md) (Phase 6A approval note), [`docs/reports/PHASE_4_REPORT.md`](PHASE_4_REPORT.md)

---

## D. Architecture & Product Decisions Honored

No baseline architecture or scope decisions were silently altered. Phase 4 faithfully implemented all approved locks in [`docs/DECISIONS.md`](../DECISIONS.md):
- `DEC-003` / `DEC-013` / `ADR-005`: Lean GoTrue Auth-only client (`/auth/v1/*`, zero PostgREST client code); all domain operations flow exclusively via `/api/v1` with `Bearer` JWT.
- `DEC-009`: Raw `L`/`m³` display preview + server-authoritative decimal liters + explicit **`Meteran Baru / Kembali ke Nol`** dialog on `422 RESET_CONFIRMATION_REQUIRED`.
- `DEC-012`: Mandatory **`[DEMO MODE — Email Not Sent]`** badge/notice on Screen 16 invitations; live `Unduh Tabel (CSV)` with `429 Retry-After` handling on Screen 11.
- `DEC-014` / `DEC-016`: Independent forecast sufficiency vs. per-meter 7-catatan baseline; explicit `Meteran Utama` vs. `Meteran Tambahan` separation.
- `DEC-017`: Working names `ZenQua` and `Tirta AI`.
- `DEC-022` (Option A): Light theme only in MVP; semantic CSS custom properties ready for future dark mode.
- `DEC-023` (Option A): Measurable **`Efisiensi & AI`** technical transparency panel on Screen 18 (`/help`), zero fabricated kWh/CO2 claims.
- `DEC-024` (Amended): Single-pass raw WebGL2 shader measured **`5.47 KB` (`5,598 B`) gzipped** (`<= 8 KB` budget), official toggle **`Hemat Baterai`**, Luminous Light Apple Liquid Glass strictly on floating chrome.
- `DEC-025` (Option A): All Phase 6A intelligence endpoints wired live; Screen 15 (`Tanya Tirta AI`) transparently discloses Phase 6B pending status without faking replies.

---

## E. Skills Used and Verification Evidence (`SKILLS.md` Section 7)

### 1. Installed Skills Discovered & Applied in Phase 4

| Skill Name & Exact Invocation | Source / Package | Installed Path (`SKILL.md` Read?) | Concrete Phase 4 Usage & Artifacts Influenced |
|---|---|---|---|
| `using-agent-skills` (`/agent-skills:using-agent-skills`) | Addy Osmani Agent Skills `v0.6.19` | `C:\Users\stron\.gemini\config\plugins\agent-skills\skills\using-agent-skills\SKILL.md` (**YES**) | Selected smallest relevant Phase 4 skill set from `SKILLS.md` Section 5. |
| `planning-and-task-breakdown` (`/agent-skills:planning-and-task-breakdown`) | Addy Osmani Agent Skills `v0.6.19` | `...\agent-skills\skills\planning-and-task-breakdown\SKILL.md` (**YES**) | Decomposed Phase 4 into 7 verifiable vertical slices (copy catalog -> API/Auth -> design system/shader/screens 1–5 -> screens 6–10/12 -> screens 11/13–18 -> live E2E/Impeccable -> docs). |
| `incremental-implementation` (`/agent-skills:incremental-implementation`) | Addy Osmani Agent Skills `v0.6.19` | `...\agent-skills\skills\incremental-implementation\SKILL.md` (**YES**) | Verified typecheck/lint/tests after every slice before progressing. |
| `frontend-ui-engineering` (`/agent-skills:frontend-ui-engineering`) | Addy Osmani Agent Skills `v0.6.19` | `...\agent-skills\skills\frontend-ui-engineering\SKILL.md` (**YES**) | React 19 Compiler-compliant patterns (`useSyncExternalStore`, zero `eslint-disable`), Server Component `layout.tsx`, `<Suspense>` boundaries, semantic HTML & state coverage. |
| `accessibility-engineering` (`/agent-skills:accessibility-engineering`) | Addy Osmani Agent Skills `v0.6.19` | `...\agent-skills\skills\accessibility-engineering\SKILL.md` (**YES**) | WCAG 2.2 AA tokens, `44px` touch floor, `focus-visible`, non-color status badges, accessible `<details>` chart table, skip link, and fixed orphaned `<label for>` caught in Chrome DevTools. |
| `performance-optimization` (`/agent-skills:performance-optimization`) | Addy Osmani Agent Skills `v0.6.19` | `...\agent-skills\skills\performance-optimization\SKILL.md` (**YES**) | Zero external UI/chart/font/Three.js dependencies; `5.47 KB` gzipped WebGL2 shader isolated strictly to Landing/Auth; `4.7 KB` gzipped CSS. |
| `test-driven-development` (`/agent-skills:test-driven-development`) | Addy Osmani Agent Skills `v0.6.19` | `...\agent-skills\skills\test-driven-development\SKILL.md` (**YES**) | Added `@zenqua/copy-catalog` jargon/parity tests, `api-client.test.ts` (`429 Retry-After`), `format.test.ts`, and `water-shader.test.ts` (`<= 8 KB` gzipped & FPS/DPR guard). |
| `browser-testing-with-devtools` (`/agent-skills:browser-testing-with-devtools`) | Addy Osmani Agent Skills `v0.6.19` | `...\agent-skills\skills\browser-testing-with-devtools\SKILL.md` (**YES**) | Guided live Chrome verification strategy across desktop `1440x900` and mobile `390x844` (console, network, accessibility issues, overflow, real API + DB flows). |
| `code-review-and-quality` (`/agent-skills:code-review-and-quality`) | Addy Osmani Agent Skills `v0.6.19` | `...\agent-skills\skills\code-review-and-quality\SKILL.md` (**YES**) | Audited auth error-handling edge case (preventing silent `/onboarding` redirect on `/me` failure), revoked-invite state cleanup, and zero lint suppressions. |
| `impeccable` (`audit`, `harden`, `optimize`, `polish`, `clarify`) | Impeccable `v4.13.2` | `d:\smart-water-conservation\.agent\skills\impeccable\SKILL.md` + `reference/{audit,harden,optimize,polish,clarify}.md` (**YES**) | Executed `impeccable.cmd detect --json apps/web/src`, eliminated all 15 initial `DESIGN.md` color/type-ramp advisories to **`[]` (0 findings)**, and enforced plain-language glossary across every screen. |

### 2. Specialist Subagents / Orchestration Agents Invoked (Reported Separately per `SKILLS.md` Section 3)
- Antigravity `browser` subagent (`Role: "Phase 4 Live Web E2E Verifier"`, conversation `06e14d96-bbdd-4d90-8320-bf37efc0b57f`): Executed 2 live Chrome verification passes (Pass 1 full 18-screen walkthrough across `1440x900` & `390x844`; Pass 2 focused 6-item re-verification confirming all 7 Web fixes + live `MEMBER` invite acceptance & RBAC checks).
- Bundled `agent-skills` specialist personas (`accessibility-auditor`, `code-reviewer`, `security-auditor`, `test-engineer`, `web-performance-auditor`): Not separately spawned in Phase 4 (reserved for Phase 7 comprehensive audit).

### 3. Unavailable / Unused Skills Disclosure & Non-Fabrication Statement
- Apple Design / HIG skill: Not installed (`DEC-008` official reference fallback; Mobile UI is Phase 5).
- `chrome-devtools-plugin` MCP tools were not invoked directly by the parent agent because live browser testing was delegated to the Antigravity `browser` subagent per platform delegation rules.
- **Non-Fabrication Statement:** Every skill listed above was verified on disk and read in full prior to claiming usage; every command output, byte measurement, Impeccable detect output, and Chrome E2E pass/fail finding in this report comes directly from executed runs in this session.

---

## F. Tests & Quality Checks Executed

| Check | Exact Command | Result | Key Evidence |
|---|---|---|---|
| **Prettier Format** | `pnpm format:check` | **PASS** | All matched workspace files formatted cleanly |
| **Workspace Lint** | `pnpm lint` | **PASS** | `0` errors, `0` warnings across all 6 projects (`0` `eslint-disable` suppressions in `apps/web`) |
| **Full Workspace Build** | `pnpm build` | **PASS** | `@zenqua/{config,api-contract,copy-catalog,design-tokens}`, `apps/api`, and `apps/web` (`22/22` Next.js 16.5.1 Turbopack routes compiled in `909ms`) |
| **Workspace Typecheck** | `pnpm typecheck` | **PASS** | `next typegen && tsc --noEmit` + `tsc --noEmit` across all 6 projects (`0` errors) |
| **Workspace Tests** | `pnpm test` | **PASS** | **`74/74` Node tests PASS**: `@zenqua/design-tokens` (`2/2`), `@zenqua/api-contract` (`2/2`), `@zenqua/copy-catalog` (`3/3`), `@zenqua/api` (`56/56` incl. live Postgres Groups A–D + Phase 6A), `@zenqua/web` (`11/11`) |
| **Impeccable Detector** | `.\.agent\skills\impeccable\scripts\impeccable.cmd detect --json apps\web\src` | **PASS** | **`[]` (0 findings)** after resolving all 15 initial `DESIGN.md` color/type-ramp advisories |
| **Dependency Audit** | `pnpm audit:deps` | **PASS** | `No known vulnerabilities found` (`0` external deps added in Phase 4) |
| **Secret Hygiene** | `node scripts/check-secrets.mjs` | **PASS** | `347` workspace files scanned, **`0` findings** |
| **Live Chrome E2E (Pass 1 & Pass 2)** | `browser` subagent against live `:3000` + `:4000` + Postgres + ephemeral `:4545` ES256 stub | **PASS** | Pass 1 caught 7 real Web/config defects; all 7 Web fixes applied and verified **`6/6` PASS** in Pass 2 (`0` unexpected console errors, `0` DevTools `<label>` issues, `0px` horizontal overflow on `1440x900` & `390x844`); all 3 temporary servers stopped |
| **Frozen Files Integrity** | Node `fs.statSync` byte verification | **PASS** | `ZenQua_PRD_Master_Prompt_Antigravity.md` (`68,576 B`), `underwater.avif` (`19,396 B`) untouched |

---

## G. Security Review Findings & Posture

1. **Zero Direct DB / PostgREST Exposure (`DEC-013`):** `apps/web/src/lib/supabase-auth.ts` uses native `fetch` strictly against `/auth/v1/*`; `@supabase/supabase-js` is not installed in `apps/web`, eliminating accidental PostgREST client usage and minimizing attack surface.
2. **RBAC UI Parity + Fail-Closed API:** Verified live in Chrome with both `OWNER` (`Sari Wulandari`) and `MEMBER` (`Dimas Pratama`): `MEMBER` views read-only notices (`Pengaturan ini hanya bisa diubah oleh Pemilik Rumah.`) on `/meters`, `/goals`, and `/settings/household`, while the NestJS API + PostgreSQL `FORCE RLS` enforces authorization server-side regardless of UI state.
3. **Security Headers Retained:** `apps/web/next.config.ts` continues sending `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy`.
4. **Secret Hygiene & Zero Leaks:** No `.env` file read or committed; `0` findings across `347` files; `0` vulnerabilities in `pnpm audit --audit-level=high`; ephemeral ES256 auth stub lives strictly in Antigravity `scratch/` outside the repo and is stopped.
5. **Open Risk (Unchanged):** Browser `localStorage` stores Supabase Auth access/refresh tokens for client-side SPA/App Router API calls; XSS prevention relies on React escaping + strict CSP hardening planned before Production launch (Phase 7/8).

---

## H. Performance & Green Computing Measurements

| Metric | Measured Value | Target / Budget | Status |
|---|---|---|---|
| **WebGL2 Underwater Shader (`water-shader.ts`)** | **`5,598 B` (`5.47 KB`) gzip-9** (`17,070 B` raw) | `<= 8 KB` gzipped (`DEC-024` Amended) | **PASS** |
| **Production CSS Bundle (`.next/static`)** | **`4.7 KB` gzip-9** (`20.3 KB` raw, 1 file) | Lean single-token stylesheet | **PASS** |
| **Total Production JS Chunks (All 22 Routes Combined)** | `384.9 KB` gzip-9 (`1,183.7 KB` raw across 35 code-split chunks) | Code-split per route; zero Three.js/chart/UI/font libs | **PASS** |
| **External Webfont / CDN / Icon / 3D Dependencies** | **`0`** | `0` | **PASS** |
| **Shader Frame Rate, DPR & Auto-Pause** | `<= 30 FPS` (`>= 33ms`), `dpr <= 1.5`, `IntersectionObserver`, `visibilitychange`, `Hemat Baterai` | `DEC-024` | **PASS (Unit + Live Chrome)** |
| **Core Web Vitals (LCP / INP / CLS)** | *Not yet measured with Lighthouse* | Phase 7 formal CWV benchmark | Scheduled Phase 7 |

---

## I. Cross-Platform Parity Status

- Updated [`docs/platform-parity.md`](../platform-parity.md) honestly:
  - Screens 1, 2, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15 (Phase 6A boundary), 16, 17, 18 advanced to **`WEB PASS`**.
  - Screens 3 (`/auth/sign-up`) & 4 (`/auth/reset-password`, `/auth/update-password`) built and verified against GoTrue API contract -> marked **`WEB BUILT (Staging Auth/SMTP Pending DEC-011/020)`**.
  - All Mobile rows remain **`MOBILE NOT STARTED`** (Phase 5).

---

## J. Acceptance Criteria Table

| # | Phase 4 Acceptance Criterion | Status | Evidence |
|---|---|---|---|
| 1 | Shared Indonesian single-glossary package (`@zenqua/copy-catalog`) implemented and enforced with zero jargon | **PASS** | `packages/copy-catalog` (`3/3` tests PASS); consumed across all 18 Web screens |
| 2 | All 18 PRD Section 4.2 screens implemented in `apps/web` wired to real `/api/v1` endpoints (zero mock prod paths) | **PASS** | `22/22` Next.js production routes built; live Chrome E2E verified against real NestJS API + Docker Postgres |
| 3 | Photorealistic WebGL2 underwater shader (`<= 8 KB` gz) + Luminous Light Liquid Glass + `Hemat Baterai` scoped to Landing/Auth | **PASS** | `5.47 KB` gzipped (`water-shader.test.ts` PASS); live Chrome verified `data-water-mode="live"` & `"power-saver"` toggle |
| 4 | All mandatory UX flows (`L`/`m³` + reset modal, `Catatan Langsung` vs `Perkiraan Harian`, `X/7` bar, independent forecast, non-diagnostic anomaly, `Meteran Utama` vs `Tambahan`, `[DEMO MODE]`, printable A4 + CSV, `Efisiensi & AI` on Screen 18) | **PASS** | Verified in unit tests & live Chrome E2E (`1440x900` & `390x844`) |
| 5 | Responsive desktop (`1440px`) and mobile (`390px`) layouts with `0px` horizontal overflow and WCAG 2.2 AA baseline | **PASS** | Live Chrome `0px` overflow on both viewports, `0` DevTools `<label>` issues, `impeccable detect` = `[]` |
| 6 | Lint, typecheck, build, unit/integration tests, dependency audit, and secret scan all green | **PASS** | `74/74` Node tests, `0` errors/vulns/secrets |
| 7 | Live Supabase Staging Auth signup confirmation & password reset email E2E | **BLOCKED (External Credential)** | Pending user Staging `.env` + SMTP (`DEC-011`, `DEC-018`, `DEC-020`); GoTrue auth protocol verified locally via ES256 stub |

---

## K. Known Issues, Limitations & Risks (Skeptical & Transparent Disclosure)

1. **Three Backend Phase 6A Observations Discovered During Live Phase 4 Integration Testing** *(left untouched in `apps/api` to respect Phase 4 scope boundary; documented honestly for user decision)*:
   - **K-1 (Medium — Concurrent `ACTIVE` Recommendation Cache-Miss Race):** Under React StrictMode double-mount on `/dashboard`, two simultaneous cache-miss requests to `water-intelligence.service.ts` can insert duplicate `ACTIVE` rule rows in PostgreSQL. Web currently deduplicates cards defensively on display, but the root fix belongs in `apps/api` (`pg_advisory_xact_lock` per household inside `getOrRefreshRuleRecommendations`).
   - **K-2 (Medium — English Decimal Dots & Partial-Period `ON_TARGET` Wording in Backend Strings):** Phase 6A backend strings (`forecast.coverageNote` e.g. `"rata-rata 444.000 L/hari"`, and `recommendations.engine.ts` e.g. `"490.093 L/hari berada dalam batas target harian 450.000 L/hari"`) format numbers with `.toFixed(3)` English dots (which look like thousands separators in Indonesian) and evaluate `targetStatus: 'ON_TARGET'` by comparing partial-window `totalLiters` (`4.29` measured days) against full 14-day `periodTargetLiters`. Recommends a small targeted backend patch (either before Phase 5 or in Phase 6B) to format Indonesian decimals cleanly and compare `dailyAverageLiters` vs. `activeTargetLitersPerDay` for partial windows.
   - **K-3 (Low — Local Seed Alert Row):** `apps/api/prisma/seed.ts` seeds the Day-10 spike reading directly via Prisma rather than through `POST /readings`, so `alerts` starts with `0` rows on fresh seed (rendering the clean empty state + `Pemantauan Aktif` bar on Screen 13 until a new spike reading is submitted via API). Adding one seeded `OPEN` alert with immutable `evidenceSnapshot` will make Screen 13 alert expansion immediately demoable out-of-the-box (`DEC-021`).
2. **External Credentials (`DEC-011`, `DEC-020`):** Live Supabase Staging Auth (signup email confirmation and password recovery emails) remains untested until Staging `.env` and SMTP are provisioned.
3. **Screen 15 (`Tanya Tirta AI`) Live Chat:** Intentionally displays the honest Phase 6A boundary until Phase 6B Groq gateway is implemented (`DEC-025`).
4. **Next.js 16.5 Dev Artifact Note:** Running `next dev` automatically generates `apps/web/AGENTS.md` unless disabled; it was removed after live testing and is absent from the clean repository.

---

## L. Local Demo Instructions

1. Ensure Docker PostgreSQL is running (`pnpm db:up`) and migrations + local seed are applied (`docs/TESTING.md` Section 2).
2. Start the NestJS API (`apps/api`) with `WEB_ORIGIN=http://localhost:3000,http://127.0.0.1:3000` and your Supabase Staging JWKS/Issuer (or local ES256 test issuer).
3. Start the Web App (`pnpm --filter @zenqua/web dev`) with `NEXT_PUBLIC_API_BASE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
4. Open `http://localhost:3000` to inspect the live underwater WebGL2 hero, Luminous Light Liquid Glass, `Hemat Baterai` toggle, and all 18 screens across desktop and mobile viewports.

---

## M. Recommendation & Required User Decisions

- **Recommendation:** **APPROVE PHASE 4**. All 18 screens, the shared `@zenqua/copy-catalog`, live API integration across 38 endpoints, underwater WebGL2 shader (`5.47 KB` gzipped), Impeccable 0-finding polish, and Chrome desktop/mobile E2E verification are complete and passing.
- **Optional Decision for User:** Confirm whether to include the small targeted backend polish for **K-1, K-2, and K-3** (advisory lock on recommendations cache, Indonesian decimal formatting & partial-window target comparison, and 1 seeded anomaly alert in `seed.ts`) during Phase 6B or as a quick prerequisite patch before Phase 5.

---

## N. Phase Gate Pause

**Phase 4 execution is COMPLETE and STOPPED at the Phase 4 Gate.**  
Do NOT proceed to Phase 5 (Flutter Mobile Application) until you explicitly reply with **`APPROVE PHASE 4`** (or **`REVISE PHASE 4`** / **`BLOCK PHASE 4`**).

---

## Addendum — User Approval & Pre-Phase-5 Backend Patch (`K-1`, `K-2`, `K-3` — 2026-12-09)

- **Approval Recorded:** User explicitly approved Phase 4 (`APPROVE PHASE 4`) and confirmed applying the targeted backend patch for **K-1**, **K-2**, and **K-3** prior to Phase 5.
- **K-1 Resolved (`water-intelligence.service.ts`):** Added transaction-scoped `pg_advisory_xact_lock(hashtext('zenqua:recs:' || householdId))` inside `getOrRefreshRuleRecommendations`; verified via new live PostgreSQL 4-way concurrent test `P6A-5` (`0` duplicate `ACTIVE` rows).
- **K-2 Resolved (`consumption.engine.ts`, `forecast.engine.ts`, `recommendations.engine.ts`, `anomaly.engine.ts`):** Updated `targetStatus`/`targetVarianceLiters` to compare measured usage against the effective-dated measured-span target budget (eliminating false `ON_TARGET` on partially populated windows), switched user-facing Indonesian prose numbers to `Intl.NumberFormat('id-ID')` (removing English `.000` dot confusion), and replaced `"interval"` with `"catatan berkala"` in `forecast.coverageNote`.
- **K-3 Resolved (`apps/api/prisma/seed.ts`):** Added idempotent `evaluateMeterAnomaly(...)` persistence for the seeded Day-10 spike on `Meteran Utama PDAM`, verified cleanly across 2 consecutive `prisma:seed` runs (`1` `OPEN` alert row, zero duplicates).
- **Verification:** `pnpm format:check`, `pnpm lint`, `pnpm build`, `pnpm typecheck`, `pnpm test` (**`76/76` Node tests PASS**, `apps/api` `58/58`), `pnpm audit:deps` (`0` vulns), and `scripts/check-secrets.mjs` (`0` findings across `348` files) all PASS. **Stopped cleanly awaiting explicit `RUN PHASE 5`.**
