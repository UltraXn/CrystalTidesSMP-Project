# syntax=docker/dockerfile:1.7
# Multi-stage backend: Turborepo prune -> pnpm cached TS build -> Google Distroless Node 24 (nonroot).

# Stage 0: Shared Debian 12 (glibc) Node + pnpm base matching distroless/nodejs24-debian12
FROM node:24-bookworm-slim AS base
WORKDIR /app
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
ENV CI=true
RUN corepack enable \
  && corepack prepare pnpm@10.29.3 --activate

# Stage 1: Pruner - minimal workspace slice for @crystaltides/server
FROM base AS pruner
# Pin turbo before COPY . . so source changes never re-download turbo
RUN npm install -g turbo@2.9.14
COPY . .
RUN turbo prune --scope=@crystaltides/server --docker

# Stage 2: Dependencies and Build
FROM base AS builder
COPY --from=pruner /app/out/json/ .
COPY --from=pruner /app/out/pnpm-lock.yaml ./pnpm-lock.yaml
COPY --from=pruner /app/out/pnpm-workspace.yaml ./pnpm-workspace.yaml
COPY --from=pruner /app/.npmrc ./.npmrc
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
  pnpm install --frozen-lockfile --store-dir /pnpm/store

COPY --from=pruner /app/out/full/ .
RUN NODE_OPTIONS="--max-old-space-size=4096" \
  pnpm turbo run build --filter=@crystaltides/server... \
  && pnpm prune --prod

# Stage 3: Google Distroless runtime (no shell, no package manager, UID 65532 nonroot)
FROM gcr.io/distroless/nodejs24-debian12:nonroot AS runner
WORKDIR /app

LABEL org.opencontainers.image.title="CrystalTides Web Server" \
      org.opencontainers.image.description="Express + TypeScript backend API on Google Distroless Node 24" \
      org.opencontainers.image.source="https://github.com/crystaltidessmp/crystaltides"

ENV NODE_ENV=production \
    PORT=3001 \
    NODE_OPTIONS="--max-old-space-size=768"

COPY --from=builder --chown=65532:65532 /app/node_modules ./node_modules
COPY --from=builder --chown=65532:65532 /app/package.json ./package.json
COPY --from=builder --chown=65532:65532 /app/apps/web-server/dist ./apps/web-server/dist
COPY --from=builder --chown=65532:65532 /app/apps/web-server/package.json ./apps/web-server/package.json
COPY --from=builder --chown=65532:65532 /app/packages/shared/dist ./packages/shared/dist
COPY --from=builder --chown=65532:65532 /app/packages/shared/package.json ./packages/shared/package.json

USER 65532:65532
EXPOSE 3001

HEALTHCHECK --interval=30s --timeout=5s --start-period=25s --retries=3 \
  CMD ["/nodejs/bin/node", "-e", "fetch('http://127.0.0.1:3001/api/system/health').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"]

# Distroless ENTRYPOINT is already ["/nodejs/bin/node"]
CMD ["apps/web-server/dist/index.js"]
