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
    - `experimental/native-gpu-p1-p3` (9 commits: tablero unificado `TODO.md`, `AI_SYSTEM.md`, ADR-003, observabilidad OTLP/Prometheus/Grafana, `Lazy3DContainer` + caché local R2, crash pipeline y benchmark dinámico del Mercader — `merge-tree` conflictúa hoy en `pnpm-lock.yaml` y `pnpm-workspace.yaml`; además corregir `anti_fuzzing` en `deploy/oracle-cloud/Caddyfile` porque RE2 rechaza `path_regexp dotfiles /\.(?!well-known/)`).
    - `fix/web-contrast-tokens` (15 commits en total desde `origin/develop`: tokens WCAG, galería 3D, migración `oxlint`/scripts raíz y esquemas Zod estrictos — conflictúa también en `pnpm-lock.yaml` / `pnpm-workspace.yaml`).
    - PR #21 `feat/launcher-landing-redesign` (rediseño landing alrededor de Launcher Lite — `OPEN`, `MERGEABLE`, checks verdes).
    - PR #24 `fix/web-server-link-balance-idor-freeroll` (preservar balances al re-vincular, cerrar IDOR y lock en gacha rolls — `OPEN`, `MERGEABLE`, checks verdes).
  - Revisar y resolver los cambios pendientes en el worktree principal (`C:/Users/nacho/Desktop/Portafolio/crystaltides`, rama `fix/web-contrast-tokens`, 96 archivos modificados locales + 179 eliminaciones staged en `apps/web-client/public/models/gacha/`).
  - Revisar `develop` local (`ahead 2, behind 5` respecto a `origin/develop`): sus 2 commits (`902f77b` y `dec4fdf`) ya forman parte de la historia base de `experimental/native-gpu-p1-p3` y `fix/web-contrast-tokens`, por lo que se consolidan al integrar esas ramas.
- [ ] **[IA] Fase 0 del plan de Orion (`AI_SYSTEM.md` §6)** *(código, pruebas y migraciones SQL aplicados en Supabase; falta programar Cloud Scheduler)*:
  - [x] Validar con Zod las salidas de Dungeon Master, Encuesta de Jefes y Cronista (`packages/shared/src/schemas/ai.ts`) + plantillas deterministas de respaldo.
  - [x] Calcular recompensas (`QUEST_REWARD_TABLE`) y multiplicadores (`2.0x`/`2.5x`/`3.0x KC`) estrictamente en el servidor y dejar de publicar `world_modifier_recommendation`.
  - [x] Unificar reglas anti-alucinación y aislamiento `<untrusted_player_data>` en `services/prompts/loreRules.ts` y actualizar Gemini a modelos vigentes (`gemini-3.5-flash-lite`, `gemini-3.8-flash`).
  - [x] Endpoint interno autenticado `POST /api/ai/internal/run-pipeline` + `backgroundJobService.ts` (`claim_background_job` con `FOR UPDATE SKIP LOCKED`) + conexión opt-in `ENABLE_LOCAL_AI_CRON` para `startAICronJobs()` en `index.ts`.
  - [x] Consolidar migraciones en [`database/web-server/migrations/`](database/web-server/migrations/README.md) (`005`–`008` movidos + `20261128_background_jobs_queue.sql` y `20261128_deduplicate_mod_knowledge_base.sql`) y cambiar `ragController.ts` a `.upsert()`.
  - [x] **Aplicadas en Supabase (`gyoqnqvqhuxlcbrvtfia`)**: `20261129021324` (`deduplicate_mod_knowledge_base`, reduciendo `mod_knowledge_base` de `109` a `4` filas únicas e índice `idx_mod_knowledge_unique_entity`) y `20261129021401` (`background_jobs_queue`, RLS activo y RPCs restringidas a `service_role`).
  - [ ] Crear el job en GCP Cloud Scheduler apuntando a `POST /api/ai/internal/run-pipeline` con cabecera `x-scheduler-secret`.
- [ ] **[Lore] Cerrar el diseño de Orion (`AI_SYSTEM.md` §7)**:
  - Responder preguntas abiertas de lore y de Orion.
  - Elegir nombres canónicos del cronista, del señor del gremio y del periódico del pulpo.
- [x] **[Bot] Avisos de tickets (`/ticket/notify`)**:
  - `apps/web-server` (`services/discordNotifyService.ts`) conectado en `ticketController.ts` para creación, cambio de estado y nuevos mensajes hacia `POST /ticket/notify` de `apps/discord-bot` (fail-open con timeout de 4 s; asegurar `DISCORD_BOT_URL` y `BOT_API_KEY` en el entorno de Cloud Run/Vault).
- [ ] **[Infra] Desplegar la observabilidad en la VM (`deploy/oracle-cloud/observability/README.md`)**:
  - Confirmado vía Cloudflare API (`zoneId: 5eea6b2821da6531411f0cf650a96a16`) que no existen registros DNS para `grafana.crystaltidessmp.net` ni `metrics.crystaltidessmp.net` (causa de `DNS_PROBE_FINISHED_NXDOMAIN`). En OCI (`150.136.151.234`) tampoco están aún `.env` (`OTLP_INGEST_USER`, `OTLP_INGEST_PASSWORD_HASH`, `GRAFANA_ADMIN_PASSWORD`), `observability/`, `secrets/crystalcore_metrics_token`, ni la fusión de rutas vivas (`sonar`, `mochi`, `neroultranix.dev`, `mvdiegosilva.win`) con el `Caddyfile` RE2 válido.
- [ ] **[Infra] Cierre de la migración a bare metal**:
  - Reemplazar la antigua laptop bare metal `192.168.100.52` (`Laptop-i7-3540M`, `Host laptop`) por el nuevo nodo anfitrión, actualizar `~/.ssh/config`, `frpc.toml`, Pelican Panel y Tailscale (`DESKTOP-830LF08` corresponde al escritorio local con Tailscale en `NoState`; túneles Cloudflare `CrystalTidesSMP`/`CrystaltidesSMPNodeU1` están `down`; `node`/`dev.crystaltidessmp.net` apuntan hoy a `129.153.22.62` y `mc.crystaltidessmp.net` a `147.135.8.184`).
- [ ] **[DB / CDN] Higiene pendiente en Supabase y Cloudflare R2**:
  - **Supabase (`gyoqnqvqhuxlcbrvtfia`)**: ya aplicadas en vivo `deduplicate_mod_knowledge_base`, `background_jobs_queue`, `ai_newspaper_likes`, `user_totp_secrets` y `news_likes`. Pendiente aplicar manualmente en el SQL Editor (requieren `DROP POLICY`/`DROP CONSTRAINT`, bloqueados por cancelación automática del cliente MCP) [`20261004_fix_rls_idor_and_security_advisors.sql`](database/web-server/migrations/20261004_fix_rls_idor_and_security_advisors.sql) y [`20261017_align_profile_roles.sql`](database/web-server/migrations/20261017_align_profile_roles.sql) para cerrar el IDOR legacy de `ticket_messages`, fuga de borradores en `wiki_articles`/`news` y duplicación RLS (`37` warnings `auth_rls_initplan` / `128` `multiple_permissive_policies`); evaluar mover extensión `vector` fuera de `public` y habilitar `Leaked Password Protection` + MFA en Auth.
  - **Cloudflare R2 (`crystaltides-assets` / `ctlauncher`)**: verificado que `crystaltides-assets` (`773` objetos / `14.3 MB` en `cdn.crystaltidessmp.net`, CORS `*` `GET/HEAD`, `r2.dev` apagado) contiene los **`353/353` archivos** aún trackeados bajo `apps/web-client/public/models/` (`0` faltantes en R2 + `420` adicionales), y `ctlauncher` (`185` JARs / `407.45 MB`) sirve por `mods.crystaltidessmp.net`. Ya corregido el fallback de `r2Service.ts` a `'ctlauncher'`; pendiente decidir si apagar `r2.dev` en `ctlauncher` y limpiar con `git rm --cached` los `352` binarios tras coordinar `fix/web-contrast-tokens`.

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
