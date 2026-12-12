# ADR-002: Backend Stack Lock — NestJS 12 (ESM), Fastify 5, Prisma 7.10.1 GA & TypeScript 5.9.3

- **Status:** Accepted (implements `DEC-002`, `DEC-015`)
- **Date:** 2026-12-08
- **Phase:** Phase 2 — Engineering Foundation & Monorepo

## Context
The approved architecture locks one NestJS modular monolith API using the Fastify adapter and Prisma `7.x` GA (`DEC-015`). Live npm registry reconnaissance on 2026-12-08 (`source-driven-development`) identified critical major-version compatibility boundaries across current upstream packages:
- `prisma@latest` resolves to pre-release `8.0.0-rc.41`, whereas the latest stable GA `7.x` is **`7.10.1`** (which also includes the interactive transaction options fix).
- `typescript@latest` resolves to **`7.0.2`** (native Go rewrite), which is currently incompatible with peer ranges of `typescript-eslint@8.75.0` (`<6.1.0`), `eslint-config-next@16.5.1` (`<6.1.0`), and `@nestjs/swagger@12.1.3` (`^5.5.0 || ^6.0.0`).
- `@nestjs/core@12.6.3` and `@nestjs/platform-fastify@12.6.3` (`fastify@5.12.8`) are ESM-first, aligning cleanly with Prisma `7.10.1` ESM configuration and Vitest `5.1.2`.

## Decision
1. **Pin Exact Verified Versions in `apps/api`:**
   - NestJS `12.6.3` (`@nestjs/core`, `@nestjs/common`, `@nestjs/platform-fastify`, `@nestjs/testing`) with `"type": "module"`.
   - Fastify `5.12.8` with `@fastify/helmet@13.2.1` (security headers) and `@fastify/cors@11.4.3` (strict allowlist from `WEB_ORIGIN`, rejecting `*` in `staging`/`production`).
   - Prisma **`7.10.1`** (`prisma`, `@prisma/client`, `@prisma/adapter-pg`) + `pg@8.23.1`, using `apps/api/prisma.config.ts` (`DIRECT_URL` for CLI migrations only) and `schema.prisma` without legacy `url`/`directUrl` properties (`DEC-015`).
   - TypeScript **`5.9.3`** strict mode (`module: NodeNext`, `noUncheckedIndexedAccess: true`), Vitest `5.1.2` + `unplugin-swc@2.0.0` + `@swc/core@1.16.30` for decorator-aware fast unit/integration testing via Fastify `app.inject()`.
   - Pino `10.4.0` structured JSON logging with strict secret/header redaction, sanitized `x-request-id` correlation, and a global `SafeHttpExceptionFilter` that returns canonical `@zenqua/api-contract` `ErrorResponse` payloads without exposing `5xx` stack traces.

## Alternatives Considered
- **Adopting `typescript@7.0.2` immediately:** Rejected because `typescript-eslint`, `eslint-config-next`, and `@nestjs/swagger` fail peer validation against TS 7.0.
- **Unpinned `prisma@latest` (`8.0.0-rc.41`):** Explicitly prohibited by `DEC-015`.
- **NestJS 11 CommonJS + Jest:** Viable, but mixing CJS NestJS with ESM-first Prisma 7 (`prisma.config.ts`) and ESM Vitest creates double-module friction.

## Consequences
- Zero peer dependency mismatches across API, Web, ESLint, and Prisma 7.
- Fastify `app.inject()` integration tests execute in ~300 ms without binding ephemeral network ports.
- Upgrading to TypeScript 7 or Prisma 8 later requires a dedicated migration ADR once ecosystem peers support them.
