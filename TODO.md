# CrystalTides: Tablero Único de Tareas (TODO)

Tablero consolidado de todo el ecosistema CrystalTides SMP: monorepo (`apps/web-client`, `apps/web-server`, `packages/shared`, `deploy/`, `mcp-servers/`), submódulos (`apps/launcher`, `apps/launcher-lite`, `apps/discord-bot`, `apps/game-bridge`, `plugins/crystalcore`, `mods/crystaltides-boost`) e infraestructura operativa.

> Consolidado el **2026-11-28** unificando el tablero maestro de `experimental/native-gpu-p1-p3` (`bf5fa2da`), el `Tablero de Mando.md` y las notas de `Management/` del vault de Obsidian (actualizadas al `2026-11-08`), `docs/roadmap/TODO.md`, `docs/roadmap/TODO_DISCORD_BOT.md` y el estado real verificado del repositorio.

Referencias relacionadas:
- Histórico por áreas en repo: [`docs/roadmap/TODO.md`](docs/roadmap/TODO.md) · [`docs/roadmap/TODO_DISCORD_BOT.md`](docs/roadmap/TODO_DISCORD_BOT.md)
- Plan de IA / Orion (`experimental/native-gpu-p1-p3`): `docs/architecture/AI_SYSTEM.md` · `docs/architecture/decisions/ADR-003-native-overlay.md` · `deploy/oracle-cloud/observability/README.md`

---

## 🔴 Ahora (Prioridad Inmediata)

- [ ] **[Repo / Git] Integrar las ramas pendientes hacia `develop`**:
  - Revisar y mergear en orden hacia `develop`:
    - `experimental/native-gpu-p1-p3` (9 commits: tablero unificado `TODO.md`, `AI_SYSTEM.md`, ADR-003, observabilidad OTLP/Prometheus/Grafana, `Lazy3DContainer` + caché local R2, crash pipeline y benchmark dinámico del Mercader).
    - `fix/web-contrast-tokens` (tokens WCAG, galería 3D, migración `oxlint`/scripts raíz y esquemas Zod estrictos).
    - `feat/launcher-landing-redesign` (rediseño landing alrededor de Launcher Lite).
    - `fix/web-server-link-balance-idor-freeroll` (preservar balances al re-vincular, cerrar IDOR y lock en gacha rolls).
  - Revisar y resolver los cambios pendientes en el worktree principal (`C:/Users/nacho/Desktop/Portafolio/crystaltides`, rama `fix/web-contrast-tokens`, 278 cambios locales incluyendo eliminaciones staged en `apps/web-client/public/models/gacha/`).
  - Revisar los 2 commits locales en `develop` que no están en `origin/develop` (`ahead 2, behind 5`) y consolidar.
- [ ] **[IA] Fase 0 del plan de Orion (`AI_SYSTEM.md` §6)**:
  - Validar con Zod la salida del LLM.
  - Calcular recompensas y multiplicadores estrictamente en el servidor.
  - Configurar Cloud Scheduler + `background_jobs` (colas persistentes en PostgreSQL, Mejora P3).
  - Unificar en una sola carpeta de migraciones y actualizar a los modelos de Gemini vigentes.
  - Conectar `startAICronJobs()` en `apps/web-server/services/aiCronService.ts` (hoy definido pero sin llamadores; desbloquea periódico, misiones y encuestas automáticas).
- [ ] **[Lore] Cerrar el diseño de Orion (`AI_SYSTEM.md` §7)**:
  - Responder preguntas abiertas de lore y de Orion.
  - Elegir nombres canónicos del cronista, del señor del gremio y del periódico del pulpo.
- [ ] **[Bot] Avisos de tickets (`/ticket/notify`)**:
  - Hacer que `apps/web-server` llame a `/ticket/notify` de `apps/discord-bot` cuando se crea o responde un ticket en la web (el endpoint del bot y `/ticket close <id>` ya existen).
- [ ] **[Infra] Desplegar la observabilidad en la VM (`deploy/oracle-cloud/observability/README.md`)**:
  - Validar configuración con `promtool` y `caddy validate` y activar el stack OTLP / Prometheus / Grafana (el código base vive en `experimental/native-gpu-p1-p3`, apagado por defecto).
- [ ] **[Infra] Cierre de la migración a bare metal**:
  - Primer arranque oficial en el nodo nuevo con Pelican + Tailscale, `.env` apuntando a la IP de Tailscale y prueba de lectura de extremo a extremo desde la web.

---

## 🟠 Siguiente (Corto / Mediano Plazo)

- [ ] **[Arquitectura / P6] Event Streaming en tiempo real con Redis Streams (sustitución del polling MySQL 100 ms)**:
  - En `plugins/crystalcore`: reemplazar el polling periódico sobre `command_queue` por suscripción a `stream:mc:commands` vía `XREADGROUP` (`io.lettuce` / `jedis`), ejecución síncrona en el main thread (`runTask`) y confirmación `XACK`.
  - En `apps/web-server` (`ioredis`): despachar compras de KilluCoins, recompensas de donación y comandos admin vía `XADD stream:mc:commands *` (<1 ms).
  - Fan-out en `stream:mc:events`: emitir telemetría, muertes de bosses y logros; eliminar el cronjob de 30 min en `apps/discord-bot` para sincronización reactiva de roles tras `/link` y alimentar "El Pulso".
- [ ] **[IA] Orion observa y publica (Fases 1 y 2)**:
  - MCP de solo lectura, modo Game Master con permisos propios, tabla `gm_audit_log` y flujo de aprobación del staff en Discord.
- [ ] **[IA] RAG de los 136 mods (Fase 4)**:
  - Ingesta de ítems, mobs y recetas en `mod_knowledge_base`.
- [ ] **[IA] Fine-tuning de NPCs (Fase 6)**:
  - Preparar dataset JSONL de lore/personalidad, entrenar en Colab y servir por OmniRoute en OCI (integrando Citizens / Typewriter; depende de cerrar el lore de Orion).
- [ ] **[Mapa] CrystalMap 3D**:
  - Componente React Three Fiber híbrido WebGPU + WebGL2 con streaming binario por WebSockets a 20 TPS (posiciones de jugadores, mobs y chunks), sustituyendo a BlueMap y Dynmap.
- [ ] **[Web] Panel de la Bolsa**:
  - Endpoint API en `web-server` y dashboard interactivo en `web-client` / Launcher con gráficos de velas/líneas (Recharts / Canvas) de cotizaciones históricas (`MarketplaceModule` y `/bolsa` ya existen en `CrystalCore`).
- [ ] **[Web / Launcher] El Pulso (`LiveServerFeed.tsx`)**:
  - Feed en tiempo real (SSE / WebSocket / Redis Streams) de logros, muertes de jefes, transacciones de mercado y donaciones en la web y en el Launcher.
- [ ] **[Bot] Canal de estado en vivo (`#estado`)**:
  - Mensaje auto-actualizable cada 60 s con estado (Online/Offline), TPS, RAM usada y lista de jugadores online.
- [ ] **[Bot] Comando `/stats <jugador>`**:
  - Tarjeta/embed estilo Glassmorphism sincronizada con `Account.tsx` y los 5 atributos oficiales de `PlaystyleRadarFinal.tsx`:
    - Constructor (`blocksMined + blocksPlaced`)
    - Luchador (`15 * PvP Kills + 1 * Mob Kills`)
    - Mercader (`100 * log10(KilluCoins)`)
    - Constancia (`(Días de Racha)²`)
    - Explorador (`(Horas Jugadas * 10) + Km Recorridos`)

---

## 🟡 Backlog (Planificado)

### Bot de Discord
- [ ] **[Bot] Moderación cruzada automatizada**: asignar rol `"Sancionado"` en Discord al banear en el juego y alerta de evasión de ban (misma IP / Discord ID).
- [ ] **[Bot] Anuncios de eventos en `#eventos`**: avisos automáticos al iniciar KOTH, Spleef y torneos.
- [ ] **[Bot] Roles por horas jugadas**: asignación automática según playtime registrado en `linked_accounts`.
- [ ] **[Bot] Mantenimiento interno**: comando `/bot reload` (reiniciar subsistemas sin apagar el proceso) y migrar los loggers restantes al servicio `Logger`.
- [ ] **[Bot] Encendido remoto**: Wake-on-LAN desde el VPS y API de Pelican para arrancar o parar el mundo.

### Plataforma Web & Admin
- [ ] **[Web / Admin] Administración de Gacha & Drop Rates en vivo**: UI en `/admin` para editar probabilidades de ítems y pools arcade sin redeploy (`packages/shared/src/gacha.ts`).
- [ ] **[Web / Seguridad] Confirmación 2FA destructiva en Consola Web**: requerir código TOTP o contraseña para comandos críticos (`/stop`, `/op`, `/ban`) desde el panel web.
- [ ] **[Web] Leaderboard de speedruns**: pestaña en web y launcher con mejores tiempos históricos por mazmorra (`DungeonSpeedrunModule` y `/speedrun` ya existen en `CrystalCore`).
- [ ] **[Web] Marcos de perfil (Avatar Frames)**: cosméticos circulares para el avatar del usuario.
- [ ] **[Web] Revisión responsive**: verificar y ajustar layout en tablet y móvil tanto en la web pública como en `/admin`.
- [ ] **[Web] Debug Hero Slides**: revisar funcionalidad de carrusel en Hero/Broadcast Manager (baja prioridad).

### Launcher & Juego
- [ ] **[Launcher] Emotes propios en `Crystal Relay`**: subida y validación (máx. 128×128 px, PNG/WebP/GIF animado/SVG), compresión en Cloudflare R2 (`/emotes/{guild_id|user_id}/{emote_id}.webp`), autocompletado `:emote:` y selector de favoritos en `Chat_Input_Footer`.
- [ ] **[Juego] Portales rotativos a dimensiones temporales**: script KubeJS / Datapack con apertura periódica y aviso sonoro.
- [ ] **[Juego] Eventos "First Blood" y cofres ocultos**: anuncios del primer logro épico del día y spawn aleatorio de cofres con pistas en el chat.

### Infraestructura, Bridge, IA & Calidad
- [ ] **[Infra / P5] Correlation ID y health check profundo**: propagar `x-request-id` en todas las respuestas e implementar `GET /api/system/deep-health` + alertas diagnósticas.
- [ ] **[Observabilidad] Trazas OpenTelemetry (OTel)** en `apps/web-server` (las métricas OTLP ya están implementadas en `experimental/native-gpu-p1-p3`).
- [ ] **[IA / P3] Caché LRU del RAG**: cachear embeddings y resultados de `hybrid_search_rrf` para evitar llamadas repetidas a Gemini y Cohere.
- [ ] **[Bridge / P4] Buffer offline del `game-bridge`**: cola persistente con reintento backoff exponencial y protocolo binario MessagePack (hoy la cola en memoria de 256 mensajes descarta bajo desconexión).
- [ ] **[Calidad / BDD] Suite `tienda_donaciones.feature`**: pruebas BDD en español del flujo de tienda / donaciones Ko-Fi (completando las 11 suites existentes en `apps/web-client/cypress/e2e/features/`).
- [ ] **[Calidad / Design System] Storybook, Visual Regression & Code Connect**:
  - Integrar **Figma Code Connect** (`.figma.tsx`) para componentes del Launcher (`LaunchButton`, `FriendsPanel`, `ProfileCard`, `NewsFeed`, `HUD`).
  - Configurar **Chromatic** en GitHub Actions para regresión visual en PRs.
  - Activar **`@storybook/addon-a11y` (`axe-core`)** para auditorías WCAG 2.2 AAA y **`@storybook/test` (`play()`)** para pruebas de interacción.
- [ ] **[Calidad] Sentry**: captura de errores en `web-client`, `web-server` y `launcher-lite` con scrubbing de PII.
- [ ] **[Calidad / DevOps] Renovate Bot**: automatización de actualización de dependencias (`pnpm`).
- [ ] **[MCP / Docs] Deuda menor en `mcp-servers/oracle-mcp`**:
  - Completar instrucciones Windows (`For Windows - TODO`) en `mcp-servers/oracle-mcp/README.md` (líneas 252, 322, 400).
  - Revisar tradeoff de búsqueda fallback (`TODO(rg)`) en `mcp-servers/oracle-mcp/src/oci-cloud-mcp-server/oracle/oci_cloud_mcp_server/server.py:407`.

---

## 🔵 Por Evaluar

- [ ] **[Plugin] Estado del staff solo por Redis Pub/Sub**.
- [ ] **[Plugin] Motor de gacha parametrizable** desde la web.
- [ ] **[Plugin] Puente con SpacetimeDB** para eventos y telemetría.
- [ ] **[Bot] Soporte con IA** para dudas básicas (posible faceta de Orion).
- [ ] **[Web] PostHog** (mapas de calor y sesiones, sujeto a banner de consentimiento GDPR).
- [ ] **[Calidad] Convivencia de 2 frameworks E2E**: decidir si conviven Cypress + Cucumber (BDD) y Playwright (flujo principal + Docker baselines).
- [ ] **[Launcher] Exclusión de Windows Defender en un clic**: no recomendada por tocar seguridad del sistema.

---

## ✅ Hecho (verificado en el ecosistema hasta 2026-11)

> Nota: varios de estos ítems están completados en `experimental/native-gpu-p1-p3` o ramas de feature pendientes de merge a `develop`.

- [x] **[P2] Esquemas Zod y contratos centralizados** en `packages/shared` (`@crystaltides/shared`, 31/31 rutas cubiertas y esquemas duplicados eliminados).
- [x] **[P1] Optimización WebGL Three.js y Caché R2** (`Lazy3DContainer` con `IntersectionObserver` y caché local persistente para assets `.geo.json` / `.png` — en `experimental/native-gpu-p1-p3`).
- [x] **Deep linking `crystaltides://`** limitado a `crystaltidessmp.net` (`tauri-plugin-deep-link`).
- [x] **Crash pipeline del Launcher & Backend** con volcado sanitizado e ingesta en `web-server` (`experimental/native-gpu-p1-p3`).
- [x] **Benchmark dinámico de inflación del Mercader** en `PlaystyleRadarFinal.tsx` (`experimental/native-gpu-p1-p3`).
- [x] **Observabilidad (código base)**: exportador en `CrystalCore`, OTLP en `web-server`, Prometheus y Grafana (`experimental/native-gpu-p1-p3`).
- [x] **Feed del launcher con datos reales** (estado del servidor y changelog dinámico en `newsController.ts`).
- [x] **Higiene de dependencias y tooling**: `pnpm` workspaces, SWC, `oxlint`, un solo Playwright y untrack de `.tools/pmd-bin-7.10.0/`, `.turbo/` y `mutation.html`.
- [x] **Chat bridge Discord ↔ Minecraft** bidireccional (`chatBridgeService.ts`) + recolector de chismes con resolución de hilos 72 h (`discordGossipWatcher.ts`).
- [x] **Sincronización de roles en Discord** tras verificación `/link` (`syncService.ts`).
- [x] **Gamificación de sugerencias**: 100 KC al enviar + 500 KC al aprobar y validador dual IA/NLP (`suggestionValidatorService.ts`).
- [x] **Módulos IA base (código)**: cadena Multi-LLM (`llmFallbackPipeline.ts`), RAG (`ragService.ts`), `newspaperService.ts`, `questService.ts` (`/misiones`) y `aiPollService.ts` (pendiente activar cron en Fase 0).
- [x] **Módulos in-game en `CrystalCore`**: `MarketplaceModule` (`/bolsa`), `DungeonSpeedrunModule` (`/speedrun`), `BossTelemetryModule`, `ProfileModule` y `VaultAPI`.
- [x] **Web & Admin core**: Staff Hub (Kanban, Calendar, Google Calendar, Notion), Wiki/Bestiario 3D + extracción de modelos a `public/models/`, Gacha 3D, Foros, Encuestas, Tickets, 2FA TOTP admin, SEO nativo React 19, TanStack Query y 11 suites Cypress/Cucumber BDD.
- [x] **Launcher Lite (fases 1 a 6)**: Device Code, ZGC generacional, GraalVM y prioridad de E/S; migración bare metal base con Pelican y Tailscale.

---

## 🗑️ Descartado

- [x] **Overlay nativo en Rust con Dear ImGui (`-javaagent`) y su beta cerrada** (descartado en ADR-003).
- [x] **BlueMap y Dynmap**: sustituidos por CrystalMap 3D.
