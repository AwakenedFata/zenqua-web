# ZenQua — Phase Status & Project Baseline Tracker

**Last Updated:** 2026-12-23 (Phase 9 Live Cloud Staging Verification, Cross-Viewport Web Responsiveness, Web + Flutter Mobile `1A + 2A` Smooth VSync Underwater Shader & Unified Backdrop `DEC-024` 2nd Amendment — Pending Final User Approval `APPROVE PHASE 9`)  
**Active Phase:** Phase 9 — **COMPLETE (LIVE CLOUD STAGING + UAS DELIVERABLES VERIFIED; SEPARATE PRODUCTION INFRA PENDING USER PROVISIONING — AWAITING `APPROVE PHASE 9`)**  
**Git Remote & Branch:** `origin` -> https://github.com/AwakenedFata/zenqua-web.git (`main`, GitHub Actions CI `4/4` green incl. `macos-latest` iOS `DEC-010`)  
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
| **Phase 8 User Acceptance** | **`APPROVED (2026-12-12)`** | Explicitly approved (`APPROVE PHASE 8, LANJUT PHASE 9`, 2026-12-12). Live Supabase Staging (`zenqua-staging`, PG `17.12`), Groq live, GitHub `origin` CI `4/4` green (incl. `macos-latest` iOS `DEC-010`), Railway Staging API (`https://zenqua-web-production.up.railway.app`), and Vercel Staging Web (`https://zenqua-app.vercel.app`) verified. |
| **Phase 9 Deliverables Completion** | **`COMPLETE (UAS EVALUATION & LIVE CLOUD STAGING VERIFIED; SEPARATE PRODUCTION INFRA PENDING — 2026-12-12)`** | Verified live public cloud Staging stack end-to-end: Railway API (`/health` `p95 96.5 ms`, `/health/ready` live PG `17.12` **`p95 49.1 ms`**, strict CORS allowlist rejecting evil origins), Vercel Web (`TTFB 25.8 ms`, **`LCP 288.0 ms`**, **`CLS 0`**, `1.5×` DPR cap on `3×` display, `0` console/CSP/CORS errors across `125` requests, `Hemat Baterai` toggle live), fixed & re-verified mobile `390×844` landing navbar overlap (`6eee3ac`), verified Supabase Staging security catalog (`verify-staging.mjs` `5/5` DB/Data-API/JWKS checks PASS; expired JWT rejected cleanly), delivered complete UAS evaluation package ([`docs/USER_GUIDE.md`](USER_GUIDE.md), [`docs/UAS_TECHNICAL_REPORT.md`](UAS_TECHNICAL_REPORT.md), [`docs/UAS_DEMO_SCRIPT.md`](UAS_DEMO_SCRIPT.md)), updated [`docs/GREEN_COMPUTING.md`](GREEN_COMPUTING.md), [`docs/RUNBOOK.md`](RUNBOOK.md) (incl. Section 6 Production Promotion Gate), [`infra/deployment/README.md`](../infra/deployment/README.md), [`docs/DECISIONS.md`](DECISIONS.md), [`docs/platform-parity.md`](platform-parity.md), and [`README.md`](../README.md). *(Honest disclosure: separate Production Supabase project `DEC-018` + Custom SMTP `DEC-020` remain unprovisioned by user; UAS demo runs exclusively on Staging per approved `DEC-021` Option A.)* Report persisted in [`docs/reports/PHASE_9_REPORT.md`](reports/PHASE_9_REPORT.md). |
| **Phase 9 User Acceptance** | **`PENDING USER APPROVAL`** | **Stopped at Final Phase 9 Gate awaiting explicit `APPROVE PHASE 9`.** |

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
| **Phase 8** | Staging Deployment & Release Candidate | **APPROVED** | **APPROVED (2026-12-12)** | [`docs/reports/PHASE_8_REPORT.md`](reports/PHASE_8_REPORT.md) |
| **Phase 9** | Production Launch, Monitoring & UAS Evaluation | **COMPLETE — PENDING USER APPROVAL** | **Awaiting `APPROVE PHASE 9`** | [`docs/reports/PHASE_9_REPORT.md`](reports/PHASE_9_REPORT.md) |

---

## 3. Verified Repository Inventory (Actual Files on Disk — Phase 9 Complete)

```text
d:\smart-water-conservation\
├── .git/                                      # Connected to origin https://github.com/AwakenedFata/zenqua-web.git (main)
├── .github/workflows/ci.yml                   # Verified 4/4 GREEN CI (Secrets, Node+Postgres FORCE RLS, Android, macOS iOS)
├── .agent/skills/impeccable/                  # Verified project-scoped Impeccable v4.13.2
├── .agents/hooks.json                         # Impeccable hook configuration
├── .impeccable/                               # design.json sidecar & Phase 1 critique snapshot
├── .gitignore / .dockerignore                 # Strict secret (.env*) & container build exclusions
├── .npmrc                                     # Supply-chain hardening (ignore-scripts=true)
├── .env.example                               # Placeholder-only 4-environment config template (zero secrets)
├── railway.json                               # Railway Dockerfile & /api/v1/health configuration
├── .editorconfig / .prettierrc.json / .prettierignore / eslint.config.mjs
├── package.json / pnpm-workspace.yaml / pnpm-lock.yaml
├── README.md                                  # Clean-clone setup guide + Live Staging URLs + Doc index
├── AGENTS.md / SKILLS.md / PRODUCT.md / DESIGN.md
├── ZenQua_PRD_Master_Prompt_Antigravity.md    # Frozen original input specification (untouched, 68,576 B)
├── underwater.avif                            # User-provided underwater reference (untouched, 19,396 B)
├── scripts/
│   ├── check-secrets.mjs                      # Workspace secret & .env hygiene scanner (432+ files scanned, 0 findings)
│   └── verify-staging.mjs                     # Live Supabase Staging verifier (Group C1-C3, PGRST002, ES256 JWKS, /me)
├── apps/
│   ├── api/                                   # NestJS 12 ESM + Fastify 5 + Prisma 7.10.1 (live on Railway Southeast Asia)
│   ├── web/                                   # Next.js 16.5.1 App Router + React 19 (live on Vercel + vercel.json)
│   └── mobile/                                # Flutter 3.47.2 / Dart 3.13.2 (24/24 tests, Android APK, macOS iOS CI PASS)
├── packages/
│   ├── config/                                # Shared strict TypeScript & ESLint configs (@zenqua/config)
│   ├── copy-catalog/                          # Single authoritative Bahasa Indonesia glossary (@zenqua/copy-catalog)
│   ├── design-tokens/                         # Canonical WCAG 2.2 AA design tokens (@zenqua/design-tokens)
│   └── api-contract/                          # OpenAPI 3.1 contract (44 endpoints) & TS guards (@zenqua/api-contract)
├── infra/
│   ├── docker/                                # docker-compose.yml (Postgres 16 port 5433 + Mailpit) & 01-init-roles.sql
│   ├── supabase/                              # bootstrap-roles.sql (PG 17 hardened) & STAGING_RUNBOOK.md (Risks S-01..S-10)
│   └── deployment/                            # README.md (live URLs + 4-env matrix) & render.yaml
└── docs/
    ├── PRD.md / DECISIONS.md / PHASE_STATUS.md / ARCHITECTURE.md / SECURITY.md / RUNBOOK.md / API.md / TESTING.md / GREEN_COMPUTING.md / platform-parity.md
    ├── USER_GUIDE.md / UAS_TECHNICAL_REPORT.md / UAS_DEMO_SCRIPT.md  # Phase 9 UAS Evaluation & User Documentation
    ├── ADR/                                   # ADR-001..ADR-005
    ├── api/                                   # zenqua-v1.postman_collection.json (44/44 endpoints)
    ├── design/                                # REFERENCES.md, tokens.json, UX_ARCHITECTURE.md, UX_COPY_GUIDELINES.md, preview/
    └── reports/                               # PHASE_0_REPORT.md .. PHASE_9_REPORT.md (incl. 6A & 6B)
```

---

## 4. Verified Cloud & External Services Matrix (`DEC-011`, `DEC-018`, `DEC-020`, `DEC-021`)

| Service | Target Role | Current Status | Verified Evidence |
|---|---|---|---|
| **GitHub Repository & CI (`DEC-010`)** | Source + 4-job CI | **PROVISIONED & VERIFIED** | https://github.com/AwakenedFata/zenqua-web — Run `48952181102` `4/4` GREEN incl. `macos-latest` `flutter build ios --no-codesign` |
| **Supabase Staging (`DEC-018`, `DEC-021`)** | Staging DB/Auth + UAS Demo | **PROVISIONED & LIVE VERIFIED** | `zenqua-staging` (`lsoyzvlntetppmhchhyn`, PG `17.12`, `ap-southeast-1`), Data API disabled (`PGRST002`), `FORCE RLS` `13/13`, `ES256` JWKS |
| **Railway Staging API (`Southeast Asia`)** | Public Staging Backend | **PROVISIONED & LIVE VERIFIED** | https://zenqua-web-production.up.railway.app — `/health` `p95 96.5 ms`, `/health/ready` `database: "up"` `p95 49.1 ms`, strict CORS allowlist |
| **Vercel Staging Web** | Public Staging Frontend | **PROVISIONED & LIVE VERIFIED** | https://zenqua-app.vercel.app — `TTFB 25.8 ms`, `LCP 288.0 ms`, `CLS 0`, strict CSP/HSTS/XFO/nosniff, `0` console/CSP/CORS errors |
| **Groq AI (`openai/gpt-oss-20b`)** | Server-side Tirta AI | **PROVISIONED & LIVE VERIFIED** | `TIRTA_CHAT` `201`, `fallbackUsed: false`, `1,233 ms`, `986` tokens; deterministic fallback verified |
| **Supabase Production (`DEC-018`)** | Dedicated Production DB/Auth | **NOT YET PROVISIONED** | Required before promoting `APP_ENV=production` (`docs/RUNBOOK.md` §6); kept 100% separate from Staging demo data (`DEC-021` Option A) |
| **Custom SMTP (`DEC-020`)** | Production Transactional Email | **NOT YET PROVISIONED** | Staging runs cleanly with `[DEMO MODE — Email Not Sent]`; Production requires Resend/Brevo + verified SPF/DKIM |

---

## 5. Phase 9 Gate Checklist (`COMPLETE — PENDING USER APPROVAL`)

- [x] Phase 8 formally recorded as `APPROVED` (`docs/reports/PHASE_8_REPORT.md` Addendum + `docs/PHASE_STATUS.md`)
- [x] Live public cloud Staging verified end-to-end on **Railway (`https://zenqua-web-production.up.railway.app`)** and **Vercel (`https://zenqua-app.vercel.app`)**: security headers (CSP/HSTS/XFO/nosniff), strict CORS allowlist (+ negative evil-origin test), `70`-request live cloud WAN latency (`0%` errors, `/health/ready` `p95 49.1 ms`), Supabase Staging `verify-staging.mjs` catalog/Data-API/JWKS verification, and live Chrome DevTools CWV (`LCP 288.0 ms`, `CLS 0`, `0` console/CSP/CORS errors across `125` requests)
- [x] Mobile `390×844` landing navbar overlap detected during live Vercel Chrome inspection, fixed cleanly (`6eee3ac`), deployed to Vercel, and re-verified live
- [x] Complete Bahasa Indonesia User Guide authored ([`docs/USER_GUIDE.md`](USER_GUIDE.md))
- [x] Academic Green Computing & Sustainable AI Technical Report authored ([`docs/UAS_TECHNICAL_REPORT.md`](UAS_TECHNICAL_REPORT.md))
- [x] Time-boxed Live UAS Presentation & Demo Script authored ([`docs/UAS_DEMO_SCRIPT.md`](UAS_DEMO_SCRIPT.md))
- [x] Operational & baseline docs synchronized ([`docs/GREEN_COMPUTING.md`](GREEN_COMPUTING.md), [`docs/RUNBOOK.md`](RUNBOOK.md) incl. §6 Production Promotion Gate, [`infra/deployment/README.md`](../infra/deployment/README.md), [`docs/DECISIONS.md`](DECISIONS.md), [`docs/platform-parity.md`](platform-parity.md), [`README.md`](../README.md))
- [x] Honest, non-fabricated disclosure of separate Production infrastructure (`DEC-018` Supabase Production + `DEC-020` Custom SMTP) vs. verified public Staging UAS deployment (`DEC-021` Option A)
- [x] Final quality, security, link-integrity, secret hygiene, dependency audit, and regression checks executed and passing
- [x] Final Phase 9 Report persisted in [`docs/reports/PHASE_9_REPORT.md`](reports/PHASE_9_REPORT.md)
- [ ] **Explicit final user approval (`APPROVE PHASE 9`)**
