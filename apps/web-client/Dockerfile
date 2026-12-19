# syntax=docker/dockerfile:1.7
# Multi-stage frontend: Turborepo prune -> pnpm cached Vite build -> unprivileged Nginx runner.

# Stage 0: Shared Node + pnpm base (cached across pruner & builder)
FROM node:24-alpine AS base
WORKDIR /app
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
ENV CI=true
RUN apk add --no-cache libc6-compat \
  && corepack enable \
  && corepack prepare pnpm@10.29.3 --activate

# Stage 1: Pruner - minimal workspace slice for @crystaltides/client
FROM base AS pruner
# Pin turbo before COPY . . so source changes never re-download turbo
RUN npm install -g turbo@2.9.14
COPY . .
RUN turbo prune --scope=@crystaltides/client --docker

# Stage 2: Dependencies and Vite build
FROM base AS builder
# Install only dependencies needed for this scope (BuildKit cache mount + layer cache)
COPY --from=pruner /app/out/json/ .
COPY --from=pruner /app/out/pnpm-lock.yaml ./pnpm-lock.yaml
COPY --from=pruner /app/out/pnpm-workspace.yaml ./pnpm-workspace.yaml
COPY --from=pruner /app/.npmrc ./.npmrc
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
  pnpm install --frozen-lockfile --store-dir /pnpm/store

# Public Vite build-time configuration (never pass private secrets as build args)
ARG VITE_SUPABASE_URL
ARG VITE_SUPABASE_ANON_KEY
ARG VITE_API_URL
ARG VITE_CDN_URL=""
ENV VITE_SUPABASE_URL=$VITE_SUPABASE_URL \
    VITE_SUPABASE_ANON_KEY=$VITE_SUPABASE_ANON_KEY \
    VITE_API_URL=$VITE_API_URL \
    VITE_CDN_URL=$VITE_CDN_URL

COPY --from=pruner /app/out/full/ .
RUN NODE_OPTIONS="--max-old-space-size=4096" \
  pnpm turbo run build --filter=@crystaltides/client...

# Stage 3: Minimal unprivileged Nginx runtime (never escalates to root)
FROM nginxinc/nginx-unprivileged:1.27-alpine AS runner

LABEL org.opencontainers.image.title="CrystalTides Web Client" \
      org.opencontainers.image.description="React + Vite frontend served by unprivileged Nginx" \
      org.opencontainers.image.source="https://github.com/crystaltidessmp/crystaltides"

USER 101:101

COPY --from=builder --chown=101:101 /app/apps/web-client/dist /usr/share/nginx/html
COPY --chown=101:101 deploy/nginx/nginx.conf /etc/nginx/conf.d/default.conf

ENV PORT=8080
EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD ["wget", "-q", "-O", "/dev/null", "http://127.0.0.1:8080/healthz"]

CMD ["nginx", "-g", "daemon off;"]
