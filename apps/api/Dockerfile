# ZenQua Backend API — Production / Staging Multi-Stage Container Image (Phase 8 RC)
# Build from repository root:
#   docker build -f apps/api/Dockerfile -t zenqua-api:0.8.0-rc1 .
#
# Governance (DEC-013, DEC-015):
# - Never embeds secrets or .env files into the image.
# - Never auto-runs `prisma migrate deploy` on container startup (migrations run explicitly
#   in CI / release job via DIRECT_URL as zenqua_migrator; runtime uses DATABASE_URL as
#   non-owner NOBYPASSRLS zenqua_app_runtime).
# - Runs as unprivileged non-root UID 1001.

FROM node:24-alpine AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable && corepack prepare pnpm@9.15.4 --activate

FROM base AS builder
WORKDIR /app

# Copy workspace manifests first for deterministic layer caching
COPY .npmrc package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/config/package.json ./packages/config/package.json
COPY packages/design-tokens/package.json ./packages/design-tokens/package.json
COPY packages/copy-catalog/package.json ./packages/copy-catalog/package.json
COPY packages/api-contract/package.json ./packages/api-contract/package.json
COPY apps/api/package.json ./apps/api/package.json

RUN pnpm install --frozen-lockfile --filter @zenqua/api...

# Copy only shared packages + API source needed to build @zenqua/api
COPY packages/config ./packages/config
COPY packages/design-tokens ./packages/design-tokens
COPY packages/copy-catalog ./packages/copy-catalog
COPY packages/api-contract ./packages/api-contract
COPY apps/api ./apps/api

# Generate Prisma 7 client using a non-secret placeholder DIRECT_URL (no DB connection during generate)
RUN DIRECT_URL="postgresql://placeholder:placeholder@localhost:5432/postgres?schema=public" \
    pnpm --filter @zenqua/api prisma:generate \
 && pnpm --filter @zenqua/api... build \
 && pnpm --filter @zenqua/api deploy --prod --legacy /prod/api

# Ensure compiled dist/ is inside deployed bundle
RUN cp -r /app/apps/api/dist /prod/api/dist

FROM node:24-alpine AS runner
WORKDIR /app/apps/api

ENV NODE_ENV=production
ENV API_HOST=0.0.0.0
ENV API_PORT=4000

RUN addgroup -g 1001 -S zenqua \
 && adduser -S -u 1001 -G zenqua zenqua \
 && mkdir -p /app/apps/api /app/packages/api-contract

# Preserve monorepo relative path so OpenApiController resolves ../../../../../packages/api-contract/openapi.yaml
COPY --from=builder --chown=zenqua:zenqua /prod/api /app/apps/api
COPY --from=builder --chown=zenqua:zenqua /app/packages/api-contract/openapi.yaml /app/packages/api-contract/openapi.yaml

USER zenqua
EXPOSE 4000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.API_PORT || 4000) + '/api/v1/health').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "dist/main.js"]
