# CrystalTides: tablero de tareas

Tablero único de todo el ecosistema: el monorepo, sus submódulos (launcher-lite, discord-bot, game-bridge, crystalcore, crystaltides-boost) y lo operativo.
Cada tarjeta lleva su área entre corchetes.

> **Sincronizado con el vault.** Los carriles de este archivo y del _Tablero de Mando_ de Obsidian
> (`40 - Projects/CrystalTidesSMP/Management/Tablero de Mando.md`) son idénticos, tarjeta por tarjeta.
> Al mover o añadir una tarjeta, cámbiala en los dos.

Referencias: [plan de IA](docs/architecture/AI_SYSTEM.md) · [observabilidad](deploy/oracle-cloud/observability/README.md) ·
[ADR-003](docs/architecture/decisions/ADR-003-native-overlay.md) · [histórico por áreas](docs/roadmap/TODO.md) ·
[auditoría de octubre 2026](docs/archive/AUDITORIA_TODO_2026-10.md)

## 🔴 Ahora

- [ ] **[IA] Fase 0 del plan de Orion**: validar con Zod la salida del LLM, recompensas y multiplicadores calculados en el servidor, Cloud Scheduler + `background_jobs`, una sola carpeta de migraciones y modelos de Gemini vigentes (`AI_SYSTEM.md` §6).
- [ ] **[Lore] Cerrar el diseño de Orion**: responder las preguntas de lore y de Orion, y elegir los nombres del cronista, del señor del gremio y del periódico del pulpo (`AI_SYSTEM.md` §7).
- [ ] **[Infra] Desplegar la observabilidad en la VM**: validar con `promtool` y `caddy validate`, y seguir `deploy/oracle-cloud/observability/README.md`. El código ya está (experimental, apagado por defecto).
- [ ] **[Bot] Avisos de tickets**: el web-server tiene que llamar a `/ticket/notify` del bot; el endpoint y `/ticket close` ya existen.
- [ ] **[Infra] Cierre de la migración a bare metal**: primer arranque oficial en el nodo nuevo, `.env` apuntando a la IP de Tailscale y prueba de lectura desde la web.
- [ ] **[Launcher] Launcher principal en GPUI**: construir el launcher principal de escritorio en GPUI (`apps/launcher`).

## 🟠 Siguiente

- [ ] **[IA] Orion observa y publica (fases 1 y 2)**: MCP de solo lectura, modo game master con permisos propios, `gm_audit_log` y aprobación del staff en Discord.
- [ ] **[IA] RAG de los 136 mods**: ingesta de ítems, mobs y recetas en `mod_knowledge_base` (fase 4).
- [ ] **[IA] Fine-tuning de NPCs**: entrenar en Colab y servir por OmniRoute en la OCI; necesita el lore canónico (fase 6).
- [ ] **[Mapa] CrystalMap 3D**: WebGPU/WebGL2 con streaming a 20 TPS; sustituye a BlueMap y Dynmap.
- [ ] **[Bot] Estado en vivo en `#estado`**: mensaje que se actualiza cada 60 s con estado, TPS, RAM y jugadores.
- [ ] **[Bot] `/stats <jugador>`**: tarjeta con el Playstyle Radar y los 5 atributos de `PlaystyleRadarFinal.tsx`.
- [ ] **[Web] Panel de la Bolsa**: API web y gráfico de cotizaciones; el plugin ya tiene `MarketplaceModule` y `/bolsa`.
- [ ] **[Web] El Pulso**: feed en vivo de logros, jefes y donaciones en la web y en el launcher (`LiveServerFeed.tsx`).

## 🟡 Backlog

- [ ] **[Bot] Moderación cruzada**: rol "Sancionado" al banear en el juego y alerta de evasión por IP o cuenta de Discord.
- [ ] **[Bot] Anuncios en `#eventos`**: KOTH, Spleef y torneos al empezar.
- [ ] **[Bot] Roles por horas jugadas** según `linked_accounts`.
- [ ] **[Bot] `/bot reload`** y migrar los loggers que quedan al servicio `Logger`.
- [ ] **[Bot] Encendido remoto**: Wake-on-LAN desde el VPS y API de Pelican para arrancar o parar el mundo.
- [ ] **[Web] Leaderboard de speedruns**: mejores tiempos por mazmorra; el plugin ya tiene `/speedrun`.
- [ ] **[Web] Probabilidades del gacha** editables desde el panel de admin.
- [ ] **[Web] Marcos de perfil** para el avatar.
- [ ] **[Web] Revisión responsive** en tablet y móvil, web y admin.
- [ ] **[Launcher] Emotes propios en Crystal Relay**: subida a R2, autocompletado `:emote:` y selector en el chat.
- [ ] **[Juego] Portales rotativos** a dimensiones temporales con aviso.
- [ ] **[Juego] First Blood y cofres ocultos** con pistas en el chat.
- [ ] **[Infra] Correlation ID y health check profundo**: `x-request-id` en todas las respuestas y `GET /api/system/deep-health` (mejora 05).
- [ ] **[IA] Caché LRU del RAG**: cachear embeddings y resultados de `hybrid_search_rrf` para no repetir llamadas a Gemini y Cohere (mejora 03; las colas persistentes van en la fase 0).
- [ ] **[Bridge] Buffer offline del game-bridge**: reintento con backoff exponencial y MessagePack para la telemetría (mejora 04); hoy la cola de 256 descarta mensajes.
- [ ] **[Calidad] Suite BDD de la tienda**: `tienda_donaciones.feature`.
- [ ] **[Calidad] Storybook en CI**: Chromatic, `addon-a11y`, tests de interacción y Figma Code Connect.
- [ ] **[Calidad] Sentry**: captura de errores en web-client, web-server y launcher-lite, con datos personales filtrados.
- [ ] **[Calidad] Trazas OTel** en el web-server; las métricas ya están.
- [ ] **[Calidad] Renovate** para las dependencias.

## 🔵 Por evaluar

- [ ] **[Plugin] Estado del staff solo por Redis Pub/Sub**.
- [ ] **[Plugin] Motor de gacha parametrizable** desde la web.
- [ ] **[Plugin] Puente con SpacetimeDB** para eventos y telemetría.
- [ ] **[Bot] Soporte con IA** para dudas básicas; podría ser una faceta de Orion.
- [ ] **[Web] PostHog** con banner de consentimiento.
- [ ] **[Calidad] Dos frameworks E2E**: Cypress + Cucumber para BDD y Playwright para el camino principal; decidir si conviven.
- [ ] **[Launcher] Exclusión de Windows Defender en un clic**: no recomendada, porque toca la seguridad del sistema.

## ✅ Hecho (octubre 2026)

- [x] **Esquemas Zod centralizados** en `@crystaltides/shared` (31/31 rutas).
- [x] **Feed del launcher con datos reales** (estado del servidor y changelog).
- [x] **Higiene de dependencias** del monorepo (pnpm, SWC, un solo Playwright).
- [x] **Deep linking `crystaltides://`** limitado a `crystaltidessmp.net`.
- [x] **Crash pipeline** del launcher con sanitizado y endpoint de ingesta.
- [x] **Viewports 3D diferidos** y caché local de assets de R2.
- [x] **Benchmark de inflación** del Mercader en el Playstyle Radar.
- [x] **Observabilidad (código)**: exportador del plugin, OTLP del web-server, Prometheus y Grafana.
- [x] **Chat bridge Discord ↔ Minecraft** en los dos sentidos.
- [x] **Roles de Discord al vincular la cuenta** (`syncService.ts`).
- [x] **Gamificación de sugerencias**: 100 KC al enviar y 500 KC al aprobar.
- [x] **Periódico, misiones y encuestas por IA (código)**: `newspaperService.ts`, `questService.ts` y `aiPollService.ts`; no corren hasta la fase 0, porque `startAICronJobs()` nunca se llama.
- [x] **Modelos 3D de la wiki** extraídos a `public/models/`.
- [x] **Launcher Lite frente a Lunar Client**: fases 1 a 6, Device Code, ZGC generacional, GraalVM y prioridad de E/S.
- [x] **Migración del servidor de juego a bare metal** con Pelican y Tailscale.

## 🗑️ Descartado

- [x] **Overlay nativo con ImGui y su beta cerrada** (ADR-003).
- [x] **BlueMap y Dynmap**: los sustituye CrystalMap 3D.

---

_Última sincronización: 2026-10-19._
