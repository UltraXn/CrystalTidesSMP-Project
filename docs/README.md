# Documentación de CrystalTides

Índice de la documentación del monorepo. Cada submódulo (launcher, plugin, mods, bot, game-bridge)
documenta su código en su propio repositorio; aquí está lo transversal.

> **Antigüedad:** los documentos marcados con 🕰️ son de enero de 2026 y pueden no reflejar la
> división en submódulos ni los cambios posteriores. Antes de fiarte de un detalle, contrástalo
> con el código.

## Topología actual

- **Cloud Run (GCP):** `web-server` (`crystaltides-backend`) y `web-client` (`crystaltides-web`).
- **VM de Oracle Cloud:** Pelican Panel, frps, Vault, Caddy, el bot de Discord y, en experimental,
  Prometheus + Grafana (`deploy/oracle-cloud/`).
- **Servidor de Minecraft:** en un nodo Wings propio (laptop o celular), expuesto por túneles frp.
- **Supabase:** identidad y contenido web (perfiles, wiki, foro…).

## Primeros pasos

- [SETUP.md](./getting-started/SETUP.md): entorno de desarrollo.
- [DEPLOYMENT.md](./getting-started/DEPLOYMENT.md) 🕰️

## Producto

- [PRD.md](./product/PRD.md): requisitos del web-client (alcance de las pruebas E2E).

## Arquitectura

- [OVERVIEW.md](./architecture/OVERVIEW.md)
- [CRYSTAL_BRIDGE.md](./architecture/CRYSTAL_BRIDGE.md): puente entre el plugin y la web.
- [RUST_JAVA_BRIDGE.md](./architecture/RUST_JAVA_BRIDGE.md)
- [SUPABASE_INTEGRATION.md](./architecture/SUPABASE_INTEGRATION.md)
- [AI_SYSTEM.md](./architecture/AI_SYSTEM.md): plan de la IA con Orion como game master (Dungeon Master, Cronista, Oráculo, Administrador, NPCs y MCP).
- **Decisiones (ADR):**
  - [ADR-003: overlay nativo en Rust con ImGui](./architecture/decisions/ADR-003-native-overlay.md) (aceptado: no se construye)

## Componentes

- [WEB_CLIENT.md](./components/WEB_CLIENT.md) 🕰️
- [LAUNCHER.md](./components/LAUNCHER.md)
- [GAME_AGENT.md](./components/GAME_AGENT.md) 🕰️
- [DISCORD_BOT.md](./components/DISCORD_BOT.md) 🕰️

## Funcionalidades

- [FORUM_SYSTEM.md](./features/FORUM_SYSTEM.md)
- [GACHA_SYSTEM.md](./features/GACHA_SYSTEM.md)
- [GOOGLE_INTEGRATION.md](./features/GOOGLE_INTEGRATION.md)
- [STAFF_HUB.md](./features/STAFF_HUB.md)
- [USER_PROFILES.md](./features/USER_PROFILES.md)
- [AI_CREATURE_SCHEMA.json](./features/AI_CREATURE_SCHEMA.json): esquema para generar criaturas 3D de la wiki con IA.

## Operaciones

- [CI_CD.md](./operations/CI_CD.md)
- [CODE_QUALITY.md](./operations/CODE_QUALITY.md)
- [MICROSOFT_LINKING.md](./operations/MICROSOFT_LINKING.md): qué falta para vincular Minecraft con Microsoft.
- [MONITORING.md](./operations/MONITORING.md): health checks, logs, alertas y métricas.
- [SECURITY.md](./operations/SECURITY.md)
- [TROUBLESHOOTING.md](./operations/TROUBLESHOOTING.md)
- [WEB_SERVER_SECRETS.md](./operations/WEB_SERVER_SECRETS.md): Vault, Secret Manager y rotación.

## Pruebas

- [CYPRESS_CUCUMBER_BDD.md](./testing/CYPRESS_CUCUMBER_BDD.md)
- [TESTSPRITE.md](./testing/TESTSPRITE.md)

## API

- [ACCESS_POLICY.md](./api/ACCESS_POLICY.md): permisos por rol y política de cada ruta.
- [API_REFERENCE.md](./api/API_REFERENCE.md) 🕰️

## Roadmap

- [`TODO.md`](../TODO.md) (raíz): **tablero único** de tareas de todo el ecosistema, sincronizado con el _Tablero de Mando_ del vault.
- [roadmap/TODO.md](./roadmap/TODO.md): histórico por áreas de lo hecho.

## Investigación y auditorías

Estudios previos a una decisión. No describen el estado actual del código.

- [GAME_BRIDGE_DEEP_RESEARCH.md](./research/GAME_BRIDGE_DEEP_RESEARCH.md): IPC, telemetría y overlays (la parte de overlays la revisa el ADR-003).
- [TEMPORAL_UPSCALING_AND_FRAME_GENERATION_RESEARCH.md](./research/TEMPORAL_UPSCALING_AND_FRAME_GENERATION_RESEARCH.md)
- [TAURI_RUST_AUDIT_AND_STANDARDS.md](./research/TAURI_RUST_AUDIT_AND_STANDARDS.md)

## Planes de trabajo

- [`superpowers/plans/`](./superpowers/plans/): planes de las oleadas de refactor (la herramienta espera esta ruta).

## Archivo

- [`archive/`](./archive/): documentos sustituidos y handoffs ya completados, guardados como referencia.

---

Los modelos, texturas y exportaciones de Figma que antes estaban en `docs/` viven ahora en
[`assets/`](../assets/).
