# ADR-003: Web (Next.js 16.5 App Router) & Mobile (Flutter 3.47.2) Client Foundation

- **Status:** Accepted (implements `DEC-006`, `DEC-008`, `DEC-010`, `DEC-024`)
- **Date:** 2026-12-08
- **Phase:** Phase 2 — Engineering Foundation & Monorepo

## Context
Both clients must consume the same `/api/v1` REST contract and canonical WCAG 2.2 AA design tokens (`packages/design-tokens`) while respecting native platform ergonomics (Web responsive App Router vs. iOS Apple HIG + Android Material 3). Local development runs on Windows 11, which builds Android locally but cannot compile native iOS binaries (`DEC-010`).

## Decision
1. **Web Client (`apps/web`):**
   - **Next.js `16.5.1`** (App Router, Turbopack production build) + **React `19.3.1`** + TypeScript `5.9.3` strict mode.
   - Server Components by default; zero external webfont CDN dependencies (system UI stack from `@zenqua/design-tokens/tokens.css`).
   - Baseline security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`) configured in `next.config.ts`.
   - Pin workspace ESLint to **`9.39.5`** (`@eslint/js@9.39.4`) to satisfy `eslint-config-next@16.5.1` transitive plugin peers (`eslint-plugin-react`, `eslint-plugin-jsx-a11y`, `eslint-plugin-import`) cleanly without unmet-peer warnings.
2. **Mobile Client (`apps/mobile`):**
   - **Flutter `3.47.2` / Dart `3.13.2`** targeting Android and iOS (`com.zenqua`, package `zenqua_mobile`).
   - Feature-first architecture (`lib/core/{config,theme,network,routing}`, `lib/features/<feature>/{data,presentation}`) with **Riverpod (`flutter_riverpod 3.5.0`)**, **`go_router 18.2.0`**, and **Dio (`dio 5.11.1`)** including a `RequestIdInterceptor` sending `x-request-id`.
   - Strict Dart analyzer (`strict-casts`, `strict-inference`, `strict-raw-types`, `avoid_print`, `unawaited_futures`).
   - Canonical design tokens synchronized in `lib/core/theme/zenqua_tokens.dart` (`v1.2.0-phase1-rev2`).
3. **Cross-Platform CI (`DEC-010` Option A):**
   - `.github/workflows/ci.yml` includes both `flutter-android` (`ubuntu-latest`: `flutter build apk --debug`) and `flutter-ios` (`macos-latest`: `flutter build ios --no-codesign`).

## Alternatives Considered
- **ESLint 10 across workspace:** Tested during Phase 2; triggered unmet-peer warnings in `eslint-config-next@16.5.1` (`eslint-plugin-react`, `eslint-plugin-jsx-a11y`). Pinning ESLint `9.39.5` eliminated all peer warnings cleanly.
- **Flutter web build as substitute for Next.js:** Rejected by locked product baseline (`AGENTS.md` Section 2).

## Consequences
- `next build`, `next typegen && tsc --noEmit`, `eslint`, and `vitest` run cleanly in seconds.
- `flutter analyze`, `flutter test`, and Android APK builds verify locally on Windows, while iOS compilation verifies automatically on macOS CI runners once a GitHub remote is linked.
