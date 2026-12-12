# ADR-001: Monorepo Layout & Dual-Toolchain Split (`pnpm` + Flutter/Dart)

- **Status:** Accepted (implements locked `DEC-006` and `docs/PRD.md` Section 6.4)
- **Date:** 2026-12-08
- **Phase:** Phase 2 — Engineering Foundation & Monorepo

## Context
ZenQua ships two client applications — Next.js Web (`apps/web`) and Flutter Android/iOS Mobile (`apps/mobile`) — consuming one NestJS modular monolith API (`apps/api`) and shared contracts/tokens (`packages/api-contract`, `packages/design-tokens`, `packages/config`). Coordinating Node/TypeScript packages alongside a native Flutter/Dart project requires clean dependency boundaries without forcing Node package managers to manage Dart artifacts or triggering cross-ecosystem lockfile drift.

## Decision
1. **Single Git Monorepo** structured as:
   - `apps/api`: NestJS modular monolith (`@zenqua/api`)
   - `apps/web`: Next.js App Router web client (`@zenqua/web`)
   - `apps/mobile`: Flutter Android/iOS application (`zenqua_mobile`)
   - `packages/config`: Shared strict TypeScript and ESLint configs (`@zenqua/config`)
   - `packages/design-tokens`: Canonical WCAG 2.2 AA tokens (`@zenqua/design-tokens`, promoted from Phase 1 `docs/design/tokens.json`)
   - `packages/api-contract`: Shared OpenAPI 3.1 spec and TypeScript guards (`@zenqua/api-contract`)
   - `infra/docker` & `infra/deployment`: Local Docker Compose and multi-environment configuration docs
2. **Strict Dual-Toolchain Split (`DEC-006`):**
   - `pnpm@9.15.4` (`pnpm-workspace.yaml`) manages **only** `apps/api`, `apps/web`, and `packages/*` with a single root `pnpm-lock.yaml`.
   - Native Flutter/Dart (`Flutter 3.47.2` / `Dart 3.13.2`, `apps/mobile/pubspec.lock`) manages `apps/mobile` independently.
3. **Supply-Chain Hardening:** `.npmrc` sets `ignore-scripts=true` by default so arbitrary third-party postinstall scripts cannot execute silently on developer machines or CI runners.

## Alternatives Considered
- **Polyrepo (separate API, Web, Mobile repos):** Rejected because it slows contract synchronization, increases drift between OpenAPI and clients, and weakens single-PR traceability for UAS evaluation.
- **Wrapping Flutter inside pnpm/Turbo scripts:** Rejected because Windows/macOS Flutter toolchains manage their own pub cache and Gradle/CocoaPods state; coupling them to Node scripts creates brittle CI failures.

## Consequences
- Shared design tokens and API contracts compile and test deterministically inside one workspace before `apps/api` and `apps/web` build.
- CI splits cleanly into parallel `node-quality`, `flutter-android`, and `flutter-ios` jobs.
- Developers need both Node `>= 20.19` + `pnpm 9.15.x` and Flutter `3.47.x` to work across all apps.
