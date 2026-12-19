<p align="center">
  <a href="https://github.com/UltraXn/CrystalTidesSMP-Project">
    <img src="docs/images/logo.png" width="180" alt="CrystalTides Logo" />
  </a>
</p>

# <p align="center">CrystalTides</p>

<p align="center">
  <strong>Full-stack Minecraft SMP platform & monorepo</strong><br/>
  <i>Web portal, desktop launcher, game bridge daemon, Paper plugin, and performance mod</i>
</p>

<p align="center">
  <a href="./package.json"><img src="https://img.shields.io/badge/Monorepo-pnpm%20v10%20%2B%20Turborepo-4f46e5?style=for-the-badge&logo=pnpm&logoColor=white" alt="pnpm workspaces" /></a>
  <a href="./apps/web-client"><img src="https://img.shields.io/badge/Frontend-React%2019%20%2B%20Vite%206-0ea5e9?style=for-the-badge&logo=react&logoColor=white" alt="React 19" /></a>
  <a href="./apps/web-server"><img src="https://img.shields.io/badge/Backend-Node.js%2022%20%2B%20Express%205-059669?style=for-the-badge&logo=nodedotjs&logoColor=white" alt="Node.js 22" /></a>
  <a href="./apps/launcher-lite"><img src="https://img.shields.io/badge/Desktop-Tauri%20v2%20%2B%20Rust-f97316?style=for-the-badge&logo=tauri&logoColor=white" alt="Tauri v2" /></a>
  <br/>
  <a href="./plugins/crystalcore"><img src="https://img.shields.io/badge/Game_Core-Java%2021%20%2B%20Paper-d97706?style=for-the-badge&logo=openjdk&logoColor=white" alt="Java 21" /></a>
  <a href="./mods/crystaltides-boost"><img src="https://img.shields.io/badge/Mods-Fabric%20%7C%20NeoForge%20%7C%20Quilt-8b5cf6?style=for-the-badge&logo=curseforge&logoColor=white" alt="Multiloader Mods" /></a>
  <a href="./apps/web-client"><img src="https://img.shields.io/badge/3D_Engine-Three.js%20%2B%20Skinview3D-0284c7?style=for-the-badge&logo=threedotjs&logoColor=white" alt="Three.js 3D" /></a>
  <a href="./apps/web-server"><img src="https://img.shields.io/badge/AI_Engine-Cohere%20Intelligence-e11d48?style=for-the-badge&logo=probot&logoColor=white" alt="Cohere AI" /></a>
  <br/>
  <a href="./compose.yml"><img src="https://img.shields.io/badge/Infra-Pelican%20%2B%20Docker-2563eb?style=for-the-badge&logo=docker&logoColor=white" alt="Pelican Docker" /></a>
  <a href="./apps/web-server"><img src="https://img.shields.io/badge/Security-HashiCorp%20Vault-b45309?style=for-the-badge&logo=vault&logoColor=white" alt="HashiCorp Vault" /></a>
  <a href="./package.json"><img src="https://img.shields.io/badge/Linter-Oxlint%20%2B%20Clippy-0d9488?style=for-the-badge&logo=rust&logoColor=white" alt="Oxlint Rust" /></a>
  <a href="./apps/web-client"><img src="https://img.shields.io/badge/QA-Stryker%20%2B%20Playwright-ea580c?style=for-the-badge&logo=playwright&logoColor=white" alt="Stryker Mutation" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-334155?style=for-the-badge" alt="MIT License" /></a>
</p>

---

CrystalTides is an open-source Minecraft SMP platform. It connects a PaperMC server directly to a web portal, a Tauri desktop launcher, and Discord, using a custom WebSocket bridge instead of RCON.

---

## Core Components

| Module                  | What it does                                                                                                                    | Tech Stack                                         |
| :---------------------- | :------------------------------------------------------------------------------------------------------------------------------ | :------------------------------------------------- |
| **Web Client**          | Web portal with 3D skin/bone preview, community forums, live game event stream, and staff management hub.                       | React 19, Vite 6, Tailwind 4, Three.js, Skinview3D |
| **CrystalBridge V2**    | Bidirectional sync between web services and the game server (<50ms latency) via WebSocket and MySQL queue. Replaces RCON.       | Rust 2021, Tokio, WebSocket, MySQL                 |
| **Launcher Lite**       | Desktop launcher with Crash Doctor (automated crash log analyzer), memory allocation controls, and profile management.          | Tauri v2, Rust 2021, React 19, Zustand             |
| **KilluCoin Gacha**     | In-game roll system with server-side CSPRNG validation, database ledger, and inventory sync.                                    | Express 5, Zod, Supabase Auth, Redis 7             |
| **Staff Dashboard**     | Kanban board, ticket triage queues, player audit history, and direct server command console.                                    | React 19, TanStack Query, RBAC                     |
| **CrystalCore & Boost** | Paper core plugin with Redis L2 caching, plus a multiloader client mod (ThreadQoS, SaveSkip, Occlusion Culling) for better FPS. | Java 21, PaperMC, Fabric, NeoForge, Quilt, Mixins  |

---

## System Architecture

```mermaid
flowchart TB
    %% ==========================================
    %% CLIENT LAYER
    %% ==========================================
    subgraph ClientLayer ["Client Applications"]
        subgraph WebClientPortal ["Web Portal (React 19 + Vite 6)"]
            WC_UI["Dashboard & Forums"]
            WC_3D["3D Skin Engine (Three.js / Skinview3D / Boneyard)"]
            WC_PULSE["The Pulse (Live Game Events)"]
            WC_STAFF["Staff Hub (Kanban & Audits)"]
        end

        subgraph LauncherLiteApp ["Launcher Lite (Tauri v2 + Rust)"]
            LL_CORE["Game Profiler & JVM Memory Controls"]
            LL_DOC["Crash Doctor (Log & Modpack Diagnostics)"]
            LL_IPC["Local IPC Server (127.0.0.1)"]
        end

        subgraph DiscordApp ["Discord Bot (Discord.js v14)"]
            DB_SYNC["Account & Role Sync"]
            DB_NOTIF["Game Alerts & Staff Dispatch"]
        end
    end

    %% ==========================================
    %% LOCAL CLIENT GAME RUNTIME
    %% ==========================================
    subgraph LocalGameRuntime ["Client Minecraft Process (Local JVM)"]
        CLIENT_MC["Minecraft Client (Fabric / NeoForge / Quilt)"]
        BOOST_MOD["crystaltides-boost (Stonecutter 1.21-26.3)"]
        JAVA_AGENT["game-bridge.jar (-javaagent Telemetry)"]

        CLIENT_MC --- BOOST_MOD
        CLIENT_MC --- JAVA_AGENT
        BOOST_MOD -->|Frame Timings & game_ready| JAVA_AGENT
    end

    %% ==========================================
    %% CLOUD & API SERVICES
    %% ==========================================
    subgraph CloudLayer ["Cloud Services & API Gateway"]
        subgraph WebServerCore ["Web Server (Express 5 + TypeScript)"]
            API_ROUTER["REST & WebSocket API"]
            ZOD_VAL["Zod Payload Validation"]
            SSRF_GUARD["Anti-SSRF IP Guard"]
            GACHA_ENG["KilluCoin Gacha Engine"]
            COHERE_AI["Cohere AI & RAG Service"]
        end

        subgraph SecurityVault ["Auth & Secrets"]
            VAULT[("HashiCorp Vault")]
            SUPA[("Supabase Auth & Realtime")]
        end

        subgraph CloudStorage ["Asset CDN"]
            S3_CDN[("S3 / Cloudflare R2")]
        end
    end

    %% ==========================================
    %% REALTIME BRIDGE (CRYSTALBRIDGE V2)
    %% ==========================================
    subgraph BridgeHighway ["CrystalBridge V2 (Zero-RCON)"]
        WS_SIGNAL{"WebSocket Bus (<50ms)"}
        SQL_QUEUE[("MySQL Command Queue")]
        REDIS_BUS[("Redis 7 (L2 Cache & Pub/Sub)")]
        GB_DAEMON["CrystalBridge Daemon (Rust / Tokio)"]
    end

    %% ==========================================
    %% GAME INFRASTRUCTURE (BARE-METAL)
    %% ==========================================
    subgraph BareMetalGame ["Game Infrastructure (Bare-Metal)"]
        subgraph HostControl ["Host Management"]
            PELICAN["Pelican Panel"]
            WINGS["Pelican Wings Daemon (Docker Runner)"]
            FRP["FRPC Reverse Proxy Tunnel"]
        end

        subgraph GameInstance ["PaperMC Server (Java 21 LTS)"]
            PAPER["PaperMC Server"]
            CORE_PLUGIN["CrystalCore Plugin"]
            REDIS_L2["In-Memory Player L2 Cache"]
        end
    end

    %% ==========================================
    %% FLOW ARROWS & PROTOCOLS
    %% ==========================================
    %% Client Telemetry (Local Loopback)
    JAVA_AGENT <-->|Async Local IPC 127.0.0.1| LL_IPC

    %% Web & Desktop to Cloud
    WC_UI <-->|HTTPS / WSS| API_ROUTER
    WC_3D <-->|Model Assets| S3_CDN
    LL_CORE <-->|REST API| API_ROUTER
    LL_CORE <-->|Modpack Downloads| S3_CDN
    DB_SYNC <-->|RPC| API_ROUTER

    %% Cloud Internal
    API_ROUTER --- ZOD_VAL
    ZOD_VAL --- SSRF_GUARD
    API_ROUTER <--> GACHA_ENG
    API_ROUTER <--> COHERE_AI
    API_ROUTER <--> SUPA
    API_ROUTER <--> VAULT
    API_ROUTER <--> REDIS_BUS

    %% Cloud to Bridge
    GACHA_ENG -->|Transactional Enqueue| SQL_QUEUE
    API_ROUTER -->|Broadcast Alerts| WS_SIGNAL

    %% Bridge to Game Core
    GB_DAEMON <-->|Poll & Ack Commands| SQL_QUEUE
    GB_DAEMON <-->|Realtime Signal| WS_SIGNAL
    GB_DAEMON <-->|IPC Socket| CORE_PLUGIN

    %% Game Internal
    CORE_PLUGIN <-->|Hooks & Events| PAPER
    CORE_PLUGIN <-->|Player State| REDIS_L2
    WINGS -.->|Docker Exec| PAPER
    PELICAN <-->|Node Management| WINGS
    FRP -.->|Encrypted Ingress| PAPER

    %% Client Gameplay Network
    CLIENT_MC <===>|Minecraft Protocol| PAPER

    %% ==========================================
    %% HIGH-CONTRAST STYLING
    %% ==========================================
    classDef client fill:#e0f2fe,stroke:#0284c7,stroke-width:1.5px,color:#0369a1
    classDef cloud fill:#ecfdf5,stroke:#059669,stroke-width:1.5px,color:#065f46
    classDef bridge fill:#fff7ed,stroke:#ea580c,stroke-width:1.5px,color:#9a3412
    classDef game fill:#fef3c7,stroke:#d97706,stroke-width:1.5px,color:#92400e
    classDef data fill:#ede9fe,stroke:#7c3aed,stroke-width:1.5px,color:#5b21b6
    classDef runtime fill:#f1f5f9,stroke:#64748b,stroke-width:1.5px,color:#334155

    class WC_UI,WC_3D,WC_PULSE,WC_STAFF,LL_CORE,LL_DOC,LL_IPC,DB_SYNC,DB_NOTIF client
    class API_ROUTER,ZOD_VAL,SSRF_GUARD,GACHA_ENG,COHERE_AI cloud
    class GB_DAEMON,WS_SIGNAL bridge
    class PAPER,CORE_PLUGIN,PELICAN,WINGS,FRP game
    class VAULT,SUPA,S3_CDN,SQL_QUEUE,REDIS_BUS,REDIS_L2 data
    class CLIENT_MC,BOOST_MOD,JAVA_AGENT runtime
```

---

## Project Structure

```plaintext
crystaltides/
├── apps/
│   ├── web-client/         # Web portal, 3D skin viewer, forums, staff hub (React 19, Vite 6)
│   ├── web-server/         # REST & WebSocket API, gacha engine, Cohere AI, Vault auth (Express 5)
│   ├── launcher-lite/      # Lightweight desktop client with Crash Doctor (Tauri v2, Rust)
│   ├── launcher/           # Desktop suite: client, glassmorphic installer, uninstaller
│   ├── game-bridge/        # Client JVM agent (game-bridge.jar) & native Rust bridge daemon
│   └── discord-bot/        # Community bot, account linking, status alerts (Discord.js v14)
│
├── plugins/
│   └── crystalcore/        # PaperMC core plugin with Redis L2 caching and event hooks (Java 21)
│
├── mods/
│   └── crystaltides-boost/ # Multiloader client performance mod (Stonecutter 1.21-26.3, Fabric, NeoForge)
│
├── packages/
│   ├── shared/             # Shared TypeScript types, Zod schemas, and helpers
│   └── eslint-config/      # Shared workspace linting configurations
│
├── database/
│   ├── launcher/           # Client SQLite schema and local cache migrations
│   ├── minecraft/          # PaperMC server relational schemas and profile ledgers
│   └── web-server/         # Core API database migrations (auth, tickets, forums, gacha)
│
├── assets/                 # Design sources: block models, textures, Figma exports
├── deploy/                 # Docker Compose, Pelican panel configs, and systemd units
└── docs/                   # Specs, architecture notes, and component documentation
```

---

## Tech Stack

<p align="center">
  <img src="https://skillicons.dev/icons?i=react,ts,nodejs,express,rust,tauri,java,gradle,supabase,mysql,redis,tailwind,vite,threejs,docker,githubactions" alt="Tech Stack Icons" />
</p>

### Frontend & 3D

- **Framework**: [React 19](https://react.dev/), [Vite 6](https://vite.dev/) with SWC (`@vitejs/plugin-react-swc`).
- **Styles**: [Tailwind CSS 4](https://tailwindcss.com/).
- **3D Graphics**: [Three.js](https://threejs.org/), [Skinview3D](https://github.com/bs-community/skinview3d), and [Boneyard-js](https://github.com/crystaltides) for Minecraft model rendering and skeletal animations.
- **State & Data**: [TanStack Query v5](https://tanstack.com/query), [Zustand](https://zustand-demo.pmnd.rs/), [React Router v7](https://reactrouter.com/).
- **Animation**: [Framer Motion](https://www.framer.com/motion/), [GSAP 3](https://gsap.com/).

### Backend & Services

- **Runtime & Server**: [Node.js 22 LTS](https://nodejs.org/), [Express 5](https://expressjs.com/), [TypeScript 5.8](https://www.typescriptlang.org/).
- **Validation & Security**: [Zod](https://zod.dev/), [Helmet](https://helmetjs.github.io/), anti-SSRF IP filtering, and `hpp` parameter pollution prevention.
- **AI Integration**: [Cohere AI](https://cohere.com/) for content moderation and assistant workflows.
- **Secrets Management**: [HashiCorp Vault](https://www.vaultproject.io/) (`node-vault`) with dynamic token rotation.
- **Auth & Realtime**: [Supabase](https://supabase.com/) (PostgreSQL Auth, Storage, and Realtime channels).
- **Discord Bot**: [Discord.js v14](https://discord.js.org/).

### Desktop & Systems

- **Desktop Framework**: [Tauri v2](https://v2.tauri.app/).
- **Language & Runtime**: [Rust 2021](https://www.rust-lang.org/) with [Tokio](https://tokio.rs/) and [Serde](https://serde.rs/).
- **Diagnostics**: Crash Doctor (`crash_doctor.rs`) for automated log parsing and mod conflict detection.
- **Game Bridge**: Native Rust daemon for sub-50ms sync between web services and the game instance.

### Minecraft Server & Mods

- **Runtime**: [OpenJDK 21 LTS](https://openjdk.org/projects/jdk/21/).
- **Server**: [PaperMC](https://papermc.io/) API (`plugins/crystalcore`).
- **Client Modloaders**: [Fabric](https://fabricmc.net/), [NeoForge](https://neoforged.net/), and [Quilt](https://quiltmc.org/) (`mods/crystaltides-boost`).
- **Optimization Mixins**: [SpongePowered Mixins](https://github.com/SpongePowered/Mixin) implementing ThreadQoS, SaveSkip, and Occlusion Culling.

### Databases & Storage

- **Relational**: [MariaDB 10.11 LTS](https://mariadb.org/) and [MySQL 8](https://www.mysql.com/) for transactions, economy, and command queues.
- **Cache**: [Redis 7](https://redis.io/) for L2 cache, rate limits, and pub/sub messaging.
- **Object Storage**: [AWS S3](https://aws.amazon.com/s3/) / Cloudflare R2 for skins and modpack distributions.

### Infrastructure & Hosting

- **Containers**: [Docker](https://www.docker.com/) multi-stage non-root builds (`USER 10001`).
- **Game Server Management**: [Pelican Panel](https://pelican.dev/) and [Pelican Wings](https://github.com/pelican-dev/wings).
- **Tunneling**: [FRPC](https://github.com/fatedier/frp) for routing traffic without opening public ports.

### Testing & Code Quality

- **Linters**: [Oxlint](https://oxc-project.github.io/) and [ESLint 9](https://eslint.org/).
- **Mutation Testing**: [Stryker Mutator](https://stryker-mutator.io/).
- **E2E & BDD**: [Playwright](https://playwright.dev/) and [Cypress](https://www.cypress.io/) with `@badeball/cypress-cucumber-preprocessor`.
- **React Diagnostics**: [React Doctor](https://github.com/react-doctor).
- **Java Analysis**: [PMD 7](https://pmd.github.io/), [Checkstyle](https://checkstyle.org/), [SpotBugs](https://spotbugs.github.io/).
- **Rust Auditing**: `cargo clippy --pedantic`, `cargo deny check`, `cargo machete`.
- **Continuous Quality**: [SonarQube](https://www.sonarqube.org/).

---

## Getting Started

### Prerequisites

- Node.js >= 22.0.0
- pnpm >= 10.0.0 (`corepack enable pnpm`)
- Rust stable (1.80+) with `cargo`
- OpenJDK 21+

### 1. Clone the repository

```bash
git clone --recurse-submodules https://github.com/UltraXn/CrystalTidesSMP-Project.git
cd CrystalTidesSMP-Project
```

### 2. Install dependencies

```bash
pnpm install
```

> [!NOTE]
> `pnpm-workspace.yaml` enforces a 48-hour release-age delay on newly published npm packages and centralizes dependencies to prevent version drift.

### 3. Run development services

Run all web workspaces together:

```bash
pnpm dev
```

Or run individual apps:

```bash
# Web Client
pnpm client

# Web API Server
pnpm server

# Launcher Lite (Tauri dev mode)
pnpm dev:lite
```

---

## Quality Checks

Run these commands before pushing changes:

```bash
# JS/TS linting (<200ms)
pnpm lint

# React Doctor component audit
pnpm doctor
pnpm doctor:lite

# Rust linting & license audit
pnpm lint:rust
pnpm deny:rust

# Java static analysis
pnpm lint:java:pmd
pnpm lint:java:checkstyle

# Unused dependencies and export check
pnpm audit:knip
pnpm lint:deps
```

---

## Security Practices

- **Input validation**: Server endpoints validate request bodies with Zod before running handlers.
- **SSRF mitigation**: Outbound requests check IP destinations against private and link-local ranges (`RFC 1918`, `127.0.0.1`, `169.254.169.254`).
- **Database queries**: Parameterized queries only. No string concatenation in raw SQL.
- **Docker safety**: Non-root container execution (`USER 10001`), resource memory/cpu limits, and exec-form CMD for graceful SIGTERM shutdowns.

---

## Roadmap

- [x] CrystalBridge V2 (WebSocket bridge replacing RCON)
- [x] In-game gacha machine and KilluCoin transactions
- [x] Launcher Lite with Crash Doctor (crash log analyzer)
- [x] Staff dashboard with synchronized Kanban
- [/] The Pulse (cross-server live activity feed)
- [ ] BlueMap 3D map viewer inside web client

---

## License

MIT. See [LICENSE](file:///c:/Users/nacho/Desktop/Portafolio/crystaltides/LICENSE) for details.
