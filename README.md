# ZenQua — Smart Water Conservation

> **Working Name Notice:** `ZenQua` (product) and `Tirta AI` (conversational assistant, `DEC-017`) are temporary working names for the *Smart Water Conservation* UAS project (*Green Computing and Sustainable AI*).

ZenQua is a cross-platform residential water conservation platform built with **Next.js (Web)** and **Flutter (Android & iOS)** backed by one **NestJS + Fastify + Prisma 7 + PostgreSQL** modular monolith API (`/api/v1`).

---

## Repository Structure

```text
.
├── apps/
│   ├── api/                 # NestJS 12 (ESM) + Fastify 5 + Prisma 7.10.1 API (/api/v1)
│   ├── web/                 # Next.js 16.5 App Router + React 19 Web Client
│   └── mobile/              # Flutter 3.47.2 / Dart 3.13.2 (Riverpod + go_router + Dio)
├── packages/
│   ├── config/              # Shared strict TypeScript & ESLint configs (@zenqua/config)
│   ├── design-tokens/       # Canonical WCAG 2.2 AA design tokens (@zenqua/design-tokens)
│   └── api-contract/        # OpenAPI 3.1 contract & TS guards (@zenqua/api-contract)
├── infra/
│   ├── docker/              # Local PostgreSQL 16 (port 5433) + DEC-013 role init + optional Mailpit
│   └── deployment/          # Four-environment configuration matrix (local/test/staging/production)
├── docs/                    # PRD, Architecture, Decisions, ADRs, UX specs, Testing, Phase Reports
├── scripts/                 # Repo hygiene scripts (secret scan)
└── .github/workflows/       # CI quality gates (Node, Postgres, Android, macOS iOS --no-codesign)
```

---

## Prerequisites

- **Node.js** `>= 20.19.0` (verified on `v24.11.1`)
- **pnpm** `9.15.4` (`corepack enable` or `npm i -g pnpm@9.15.4`)
- **Docker Desktop / Docker Engine** (for isolated local PostgreSQL 16 on port `5433`)
- **Flutter** `3.47.2` / **Dart** `3.13.2` (with Android SDK for Android builds; macOS + Xcode or GitHub Actions `macos-latest` for iOS builds per `DEC-010`)

---

## Clean-Clone Local Setup

### 1. Environment File (Never Commit `.env`)
Copy `.env.example` to `.env` for local development (real `.env*` files are gitignored):

```powershell
Copy-Item .env.example .env
```

### 2. Start Isolated Local PostgreSQL (`localhost:5433`)
Local Docker PostgreSQL binds to host port **`5433`** (avoiding collisions with any host PostgreSQL on `5432`) and automatically initializes `zenqua_local`, `zenqua_test`, `zenqua_migrator`, and least-privilege `zenqua_app_runtime` (`NOBYPASSRLS`):

```powershell
pnpm db:up
```

*(Optional local email capture with Mailpit on `http://localhost:8025`: `docker compose -f infra/docker/docker-compose.yml --profile mail up -d`.)*

### 3. Install & Verify Node / TypeScript Workspace
`pnpm` manages only `apps/api`, `apps/web`, and `packages/*` (`ignore-scripts=true` is enabled in `.npmrc` for supply-chain safety):

```powershell
pnpm install --frozen-lockfile
pnpm build
pnpm lint
pnpm typecheck
pnpm test
```

Run the API or Web dev server locally:
```powershell
pnpm dev:api   # http://localhost:4000/api/v1/health
pnpm dev:web   # http://localhost:3000
```

### 4. Install & Verify Flutter Mobile App (`apps/mobile`)
Flutter uses native `flutter pub` / `dart` tooling (never `pnpm`):

```powershell
Push-Location apps/mobile
flutter pub get
flutter analyze
flutter test
flutter build apk --debug
Pop-Location
```

Run Flutter targeting local API on Android Emulator:
```powershell
flutter run --dart-define=APP_ENV=local --dart-define=API_BASE_URL=http://10.0.2.2:4000/api/v1
```

---

## Authoritative Project Documentation

- Governance & Engineering Rules: [`AGENTS.md`](AGENTS.md) · [`SKILLS.md`](SKILLS.md)
- Product Requirements & Decisions: [`docs/PRD.md`](docs/PRD.md) · [`docs/DECISIONS.md`](docs/DECISIONS.md) · [`docs/PHASE_STATUS.md`](docs/PHASE_STATUS.md)
- Architecture & ADRs: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) · [`docs/ADR/`](docs/ADR/) · [`infra/deployment/README.md`](infra/deployment/README.md)
- UX & Design System: [`PRODUCT.md`](PRODUCT.md) · [`DESIGN.md`](DESIGN.md) · [`docs/design/UX_ARCHITECTURE.md`](docs/design/UX_ARCHITECTURE.md) · [`docs/design/UX_COPY_GUIDELINES.md`](docs/design/UX_COPY_GUIDELINES.md) · [`docs/platform-parity.md`](docs/platform-parity.md)
- Testing & CI: [`docs/TESTING.md`](docs/TESTING.md) · [`.github/workflows/ci.yml`](.github/workflows/ci.yml)
