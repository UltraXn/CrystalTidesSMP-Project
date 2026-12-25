# syntax=docker/dockerfile:1.7
# Multi-stage frontend: Vite build → unprivileged nginx.
# nginx no tiene imagen distroless oficial: el runtime es nginx-unprivileged (uid 101, puerto 8080).

ARG NODE_IMAGE=node:24.24.0-alpine3.24@sha256:0a86784c21bbebb1d901d01fcfb06659da580c0d7e81a712d93e4fa2fb3a89f0
ARG NGINX_IMAGE=nginxinc/nginx-unprivileged:1.31.7-alpine3.24@sha256:b5047b9b76845eac124358373c6852377c52e4b05834a47647e955dd91cb8f1e
ARG TURBO_VERSION=2.9.14
ARG PNPM_VERSION=10.29.3

# Stage 1: Pruner - minimal workspace slice for @crystaltides/client (same as web-server)
FROM ${NODE_IMAGE} AS pruner
ARG TURBO_VERSION
ARG PNPM_VERSION
WORKDIR /app
# pnpm también para turbo: el monorepo no usa npm.
ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
RUN corepack enable && corepack prepare pnpm@${PNPM_VERSION} --activate \
    && pnpm add -g turbo@${TURBO_VERSION}
COPY . .
RUN turbo prune --scope=@crystaltides/client --docker

# Stage 2: Dependencies and Vite build
FROM ${NODE_IMAGE} AS builder
ARG PNPM_VERSION
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@${PNPM_VERSION} --activate

# First install only dependencies needed for this scope (layer cached).
# pnpm-lock.yaml records every platform variant, so the musl bindings
# (Tailwind Oxide, Rollup) resolve without manual installs.
COPY --from=pruner /app/out/json/ .
COPY --from=pruner /app/out/pnpm-lock.yaml ./pnpm-lock.yaml
COPY --from=pruner /app/out/pnpm-workspace.yaml ./pnpm-workspace.yaml
COPY --from=pruner /app/.npmrc ./.npmrc
RUN --mount=type=cache,id=pnpm-store,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile

# Public Vite build-time configuration (never pass private secrets as build args)
ARG VITE_SUPABASE_URL
ARG VITE_SUPABASE_ANON_KEY
ARG VITE_API_URL
ARG VITE_CDN_URL=""
# Empty: the site shows the official server.
ARG VITE_SERVER_ADDRESS=""
ARG VITE_SERVER_VERSION=""
ENV VITE_SUPABASE_URL=$VITE_SUPABASE_URL \
    VITE_SUPABASE_ANON_KEY=$VITE_SUPABASE_ANON_KEY \
    VITE_API_URL=$VITE_API_URL \
    VITE_CDN_URL=$VITE_CDN_URL \
    VITE_SERVER_ADDRESS=$VITE_SERVER_ADDRESS \
    VITE_SERVER_VERSION=$VITE_SERVER_VERSION

COPY --from=pruner /app/out/full/ .
RUN NODE_OPTIONS="--max-old-space-size=4096" \
  pnpm turbo run build --filter=@crystaltides/client...

FROM ${NGINX_IMAGE} AS runner

LABEL org.opencontainers.image.title="CrystalTides Web Client" \
      org.opencontainers.image.description="React + Vite frontend served by unprivileged Nginx" \
      org.opencontainers.image.source="https://github.com/crystaltidessmp/crystaltides"

# La imagen base más reciente (1.31.7) trae brotli-libs 1.2.0-r1 (CVE-2026-111497, crítica).
# Se actualiza solo ese paquete hasta que nginx-unprivileged publique una imagen corregida.
USER root
RUN apk upgrade --no-cache brotli-libs

USER 101:101

COPY --from=builder --chown=101:101 /app/apps/web-client/dist /usr/share/nginx/html
COPY --chown=101:101 deploy/nginx/nginx.conf /etc/nginx/conf.d/default.conf

ENV PORT=8080
EXPOSE 8080

# wget viene en BusyBox: no hace falta instalar curl ni pasar por root.
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD ["wget", "-q", "--spider", "http://127.0.0.1:8080/healthz"]

CMD ["nginx", "-g", "daemon off;"]
