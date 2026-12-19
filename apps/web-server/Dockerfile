# syntax=docker/dockerfile:1.7
# Multi-stage: build inside the image, ship a distroless runtime (sin shell ni gestor de paquetes).
# Builder en Debian (glibc) para que node_modules sea compatible con el runtime distroless.

ARG NODE_IMAGE=node:24.24.0-trixie-slim@sha256:dba4ec110a0d6a2f5c030319586a231e634325e344b80577e25f9cbf303aa6f7
ARG RUNTIME_IMAGE=gcr.io/distroless/nodejs24-debian13:nonroot@sha256:5fdb66b60fd1637afb585b529db7d4a3c58df77d6deecae93e6fb918844497fe
ARG TURBO_VERSION=2.9.14
ARG PNPM_VERSION=10.29.3

# Stage 1: Pruner - Generate minimal workspace slice for @crystaltides/server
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
RUN turbo prune --scope=@crystaltides/server --docker

# Stage 2: Dependencies and Build
FROM ${NODE_IMAGE} AS builder
ARG PNPM_VERSION
WORKDIR /app
# CI=true: sin TTY, `pnpm prune` aborta en vez de borrar node_modules.
ENV CI=true
RUN corepack enable && corepack prepare pnpm@${PNPM_VERSION} --activate

# First install only dependencies needed for this scope (layer cached)
COPY --from=pruner /app/out/json/ .
COPY --from=pruner /app/out/pnpm-lock.yaml ./pnpm-lock.yaml
COPY --from=pruner /app/out/pnpm-workspace.yaml ./pnpm-workspace.yaml
COPY --from=pruner /app/.npmrc ./.npmrc
RUN --mount=type=cache,id=pnpm-store,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile

COPY --from=pruner /app/out/full/ .
ENV NODE_OPTIONS=--max-old-space-size=8192
RUN pnpm turbo run build --filter=@crystaltides/server...

# `pnpm deploy --prod` arma un node_modules aislado solo con el grafo de runtime del server
# (`pnpm prune --prod` con node-linker=hoisted dejaba ESLint, Playwright, React…, y `--legacy`
# arrastra las dependencias de frontend del package.json raíz). @crystaltides/shared entra
# inyectado con su dist/. El dist/ del server está en .gitignore: deploy no lo copia.
RUN --mount=type=cache,id=pnpm-store,target=/root/.local/share/pnpm/store \
    pnpm --config.inject-workspace-packages=true --filter=@crystaltides/server deploy --prod /prod \
  && cp -r apps/web-server/dist /prod/dist

# Stage 3: distroless runtime, usuario nonroot (uid 65532)
FROM ${RUNTIME_IMAGE} AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3001

LABEL org.opencontainers.image.title="CrystalTides Web Server" \
      org.opencontainers.image.description="Express + TypeScript backend API on Google Distroless Node 24" \
      org.opencontainers.image.source="https://github.com/crystaltidessmp/crystaltides"

COPY --from=builder /prod ./

USER nonroot
EXPOSE 3001

# Sin curl en distroless: el healthcheck usa el fetch nativo de Node.
HEALTHCHECK --interval=30s --timeout=5s --start-period=25s --retries=3 \
  CMD ["/nodejs/bin/node", "-e", "fetch('http://127.0.0.1:3001/api/system/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]

# La imagen distroless trae `node` como ENTRYPOINT: PID 1 es node y recibe SIGTERM.
CMD ["dist/index.js"]
