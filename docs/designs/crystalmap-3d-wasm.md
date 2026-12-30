# CrystalMap 3D + WASM — Motor de Mapa 3D en Tiempo Real

- **Author:** Nero
- **Status:** Proposed (Revised post-EGM Review)
- **Date:** 2026-12-25

---

## Overview

`CrystalMap 3D` es el motor de mapa web 3D en tiempo real de CrystalTidesSMP que reemplaza a `BlueMap` y `Dynmap` dentro de la ruta `/map` de `apps/web-client`. Combina un módulo de captura en Java (`CrystalMapModule` dentro de `plugins/crystalcore`, `< 1 ms/tick` en hilo principal), un broker de streaming binario `/ws/map` en `apps/web-server` sobre OCI (Oracle Cloud Infrastructure), almacenamiento de snapshots por región (`.cm1`) en Cloudflare R2 (`crystaltides-assets/map/`), y un motor **Rust→WASM** ejecutado en un pool de Web Workers del navegador para descompresión y _greedy meshing_ sobre Three.js `0.187.0` (`WebGL2`).

En **v1 (MVP)** entrega navegación de superficie en vivo, edición de bloques agrupada a `2–5 Hz`, jugadores en tiempo real (`5–10 Hz` interpolados por frame) con `PlayerObject` de `skinview3d`, cámara _Freecam_ y _Follow-Player_, estado del servidor (`/api/server/status`), modo archivo 24/7 desde R2 cuando el servidor de juego está apagado, y filtrado en origen de subsuelo, contenedores y jugadores ocultos. Las capacidades extendidas (compilador `.ktx2` de 136 mods, overlays de CrystalTides, _pings_ web, _time-lapse_ histórico y auditoría `STAFF` X-Ray) quedan ordenadas en el **Roadmap por Fases (v2a–v2c)** para no acoplar sistemas bloqueados ni saturar la VM de OCI (`768 MB` RAM / `1 vCPU`).

## The Problem

Hoy el servidor de juego corre `youer-1.21.1` (NeoForge + Paper, 64 mods de servidor, `ItemsAdder`, `nexo`, `ModelEngine`, `PacketEvents 2.15.1`) en una laptop gestionada con Pelican (panel de contenedores) detrás de un túnel FRP (Fast Reverse Proxy) residencial (`deploy/oracle-cloud/frpc.toml.laptop`). En OCI, `crystaltides-api` (`apps/web-server`) opera dentro de un contenedor de `768 MB` de RAM y `1 vCPU` sin Redis (en una VM que ya usa `3 GB` de swap), detrás de `Caddy` (`deploy/oracle-cloud/Caddyfile`) y `nginx` (`deploy/nginx/nginx.conf`), con `/map` reducido a un `<iframe>` vacío (`apps/web-client/src/pages/Map.tsx`).

El diseño anterior (`Decisión Arquitectura - Engine 3D CrystalMap.md`, agosto 2026) proponía ejecutar _greedy meshing_ y streaming Protobuf a 20 TPS (Ticks Per Second) dentro del plugin Java y usar `@react-three/fiber` en el frontend. Ese enfoque falla en cuatro puntos concretos:

1. **Riesgo de TPS y GC en la laptop:** triangular chunks y serializar a 20 TPS en la JVM de Youer compite por CPU y memoria con 64 mods y satura el enlace de subida residencial a través de FRP.
2. **Desalineación con el frontend real:** otras vistas de `apps/web-client` ya usan Three.js `0.187.0` imperativo con `skinview3d`, `disposeThreeContext` (`apps/web-client/src/utils/threeDispose.ts`) y caché R2 (`apps/web-client/src/utils/r2AssetCache.ts`), pero no `@react-three/fiber` ni existe integración 3D en `Map.tsx`. Además, `deploy/nginx/nginx.conf` bloquea WASM (`script-src` sin `'wasm-unsafe-eval'`) y activar `COOP/COEP` para `SharedArrayBuffer` rompería OAuth, avatares externos y analíticas.
3. **Bloques de mods y plugins:** `ItemsAdder` y `nexo` usan estados de `NoteBlock`/`Tripwire`/entidades `Display`, y los 136 mods del modpack tienen texturas propias que `Block.getType()` no resuelve sin un catálogo o tintado.
4. **Exposición de supervivencia (X-ray y _stream-sniping_):** un stream público sin filtros expone cuevas, menas, cofres, bases ocultas, jugadores en `vanish` y ubicaciones exactas durante combates PvP.

## Goals

- **Presupuesto de renderizado en cliente (v1):** mantener `<= 16.6 ms/frame` (objetivo `60 FPS`, tope de refresco del monitor en escritorio) y `<= 33.3 ms/frame` (objetivo `30 FPS` en móvil de gama media con radio de 8 chunks) mediante **Rust→WASM** en Web Workers (`ArrayBuffer` transferibles, sin `SharedArrayBuffer`) y Three.js `0.187.0` (`WebGL2`).
- **Impacto acotado en el servidor de juego (v1):** mantener el costo de captura en `CrystalCore` por debajo de `< 1 ms/tick` promedio en hilo principal, con disyuntor automático que pausa la sincronización de terreno si `MSPT` (Milliseconds Per Tick) supera `35 ms` y reactiva cuando `MSPT <= 30 ms` durante `5 s` consecutivos.
- **Sincronización en vivo acotada (v1):** transmitir ediciones de bloques agrupadas a `2–5 Hz` (por sección `16³`) y posiciones de jugadores cuantizadas a `5–10 Hz` con interpolación `lerp`/Hermite por frame en cliente.
- **Disponibilidad 24/7 (v1):** permitir navegar el mapa desde el último snapshot por región (`.cm1`) almacenado en Cloudflare R2 (`crystaltides-assets/map/`) aun cuando la laptop con Youer esté apagada.
- **Enmascaramiento de supervivencia y privacidad en origen (v1):** ocultar cavidades subterráneas por iluminación (`skylight < 4`) reemplazándolas por bloque sólido, reemplazar contenedores (`chest`, `barrel`, `shulker_box`, almacenamiento de mods) por `crystalmap:masked_container`, respetar `/map stealth`, aplicar _delay_/_blur_ en PvP/Wild y excluir en origen a jugadores en `vanish` o espectador.
- **Reutilización de infraestructura existente (v1):** reutilizar `WebBridgeModule`, `r2AssetCache.ts`, `threeDispose.ts` (`disposeThreeContext`), `PlayerObject` de `skinview3d` y `/api/server/status`.

## Non-Goals

- **No ejecutar WASM ni _greedy meshing_ en el servidor Minecraft:** `CrystalCore` no cargará runtimes WASM (Chicory/Wasmtime) ni triangulará mallas en Java.
- **No hacer streaming crudo a 20 TPS:** queda descartado el envío tick-a-tick de entidades o bloques sin coalescencia.
- **No usar `SharedArrayBuffer` ni headers `COOP/COEP` en v1:** se evita romper popups OAuth, avatares externos y scripts actuales en `crystaltidessmp.net`.
- **No hacer _reflection_ en runtime para los 136 mods:** en v1 se usa paleta Vanilla + cubo tintado por bloque de mod; el compilador _offline_ `.ktx2` queda en v2a.
- **No compactar _Time-Lapse_ dentro de `crystaltides-api` (`768 MB`):** ninguna operación de fusión histórica de regiones corre dentro del contenedor API de OCI.
- **No renderizar mobs ambientales como GLTF en vivo:** v1 transmite solo jugadores; bosses `.glb` y overlays sociales se integran en v2b.
- **No soportar dimensiones de mods en v1:** v1 cubre `Overworld`, `Nether` (banda `Y < 122` con adyacencia local) y `End`; dimensiones de mods (`Deeper Darker`) quedan para v2c.
- **No habilitar edición de mundo desde la web:** el mapa es de observación (y señalización acotada en v2b).

## Open Questions

- **Capacidad concurrente de `/ws/map` en OCI (`768 MB`):** validar mediante prueba de carga el tope de conexiones WS simultáneas antes de que `crystaltides-api` supere `700 MB` RSS o toque swap; si supera 150–200 concurrentes, evaluar subida de límite del contenedor o broker dedicado.
- **Dependencia de identidad con Drasl y Vault 2FA:** `Drasl` (`online-mode=true`) y `TOTP_ENCRYPTION_KEY` (2FA hoy devuelve `503` según `Tablero de Mando.md`) quedan como prerrequisitos bloqueantes para habilitar **v2b** (_pings_ autenticados con `linked_accounts`) y **v2c** (capa `STAFF`).

## Critical User Journeys (CUJs)

### CUJ 1 (v1): Navegación en vivo de superficie y edición de bloques

- **Given:** El jugador abre `https://crystaltidessmp.net/map` en un navegador con soporte `WebGL2` y el servidor Youer está conectado al broker.
- **When:** El usuario explora la superficie en modo _Freecam_ mientras otros jugadores colocan o rompen bloques.
- **Then:** El pool de Web Workers WASM descarga los snapshots `.cm1` faltantes desde `cdn.crystaltidessmp.net/map/` (o `CacheStorage` vía `r2AssetCache.ts`), genera las mallas mediante _greedy meshing_ de un solo LOD y aplica los deltas de `2–5 Hz`, manteniendo ocultos el subsuelo (`skylight < 4`, rellenado con sólido) y los contenedores.

### CUJ 2 (v1): Seguimiento de jugadores en tiempo real

- **Given:** Hay jugadores visibles en el servidor (sin `/map stealth`, `vanish` ni modo espectador).
- **When:** El usuario selecciona a un jugador en la lista y activa _Follow-Player_.
- **Then:** La cámara sigue la transformación interpolada en cada frame de `requestAnimationFrame` sobre los paquetes `ENTITY_FRAME` de `5–10 Hz`, mostrando su skin 3D (`PlayerObject` de `skinview3d` dentro de la escena única de `MapEngine`), aplicando el _delay_ configurable (`15–30 s`) o _chunk-blur_ (`16×16`) si entra en combate PvP o zona Wild.

### CUJ 3 (v1): Exploración 24/7 con servidor apagado (Modo Archivo R2)

- **Given:** La laptop que aloja Youer está apagada o reiniciando, pero existe el último snapshot por región (`.cm1`) en `crystaltides-assets/map/` de Cloudflare R2.
- **When:** El usuario abre `/map` y navega por el mundo.
- **Then:** El visor carga desde R2 sin depender del túnel FRP ni de Youer, muestra el indicador _"Offline / Modo Archivo"_ junto al estado de `/api/server/status`, y el worker WASM reconstruye las mallas de la zona visible en `< 2 s` sin bloquear el hilo principal de React.

### CUJ 4 (v2b): Overlays CrystalTides, Bosses, Pings web y Voz opt-in

- **Given:** `Drasl` está activo y un jugador autenticado con cuenta vinculada (`linked_accounts`) navega en Spawn o zona de eventos.
- **When:** Activa los overlays (`BossTelemetry`, `Speedruns`, `Periódico/Orion IA`, `El Pulso`, `/bolsa`, _heatmap_ 24h `16×16`, anillos `Simple Voice Chat` _opt-in_) y envía un _ping_ por `POST /api/map/ping`.
- **Then:** El servidor valida JWT + esquema `Zod` (`<= 64` caracteres, texto plano sin URLs ni caracteres de control, `1 ping / 30 s`, TTL `30 s`) y difunde el marcador como `0x06 OVERLAY_EVENT` a los clientes en el Área de Interés (AOI).

### CUJ 5 (v2c): Auditoría de Staff (Subsuelo y Moderación)

- **Given:** `TOTP_ENCRYPTION_KEY` está configurada en Vault (2FA operativo) y un miembro `STAFF` tiene permiso `'map.staff_view'` en `packages/shared/src/permissions.ts`.
- **When:** Solicita un ticket efímero de un solo uso vía `POST /api/map/staff-ticket` (validado con `authorize(req, 'map.staff_view')` sobre HTTP con cookies firmadas) y lo presenta al conectar a `/ws/map`.
- **Then:** El servidor registra el acceso _append-only_ en `system_logs`, notifica a `CrystalMapModule` para emitir frames `staff_only = 1` bajo demanda solo mientras exista esa sesión activa, y habilita subsuelo y telemetría sin _delay_ únicamente para esa conexión.

## Technical Plan (Architecture)

### 1. Topología General del Sistema

```text
┌────────────────────────────────────────┐    wss:// (1 uplink autenticado)    ┌────────────────────────────────────────┐
│   Laptop Host (Youer 1.21.1 / Pelican) │ ───────────────────────────────────▶ │  OCI VM (150.136.151.234 · 768MB/1vCPU)│
│                                        │  Binario CM v1 (LZ4 + LEB128)        │  apps/web-server (@crystaltides/server)│
│  plugins/crystalcore                   │                                      │  - /ws/bridge (uplink CrystalCore)     │
│  └─ CrystalMapModule                   │                                      │  - /ws/map    (broker AOI clientes)    │
│     • Bukkit Dirty-Section Set (2-5Hz) │                                      │  - Rate Limit (CF-Connecting-IP)       │
│     • Scrubber (skylight>=4 / sólido)  │                                      └───────────┬──────────────────┬─────────┘
│     • Sampler Jugadores (5-10 Hz)      │                                                  │                  │
│     • Circuit Breaker (MSPT > 35 ms)   │                                 Snapshots .cm1   │                  │ Deltas / Entidades
└──────────────┬─────────────────────────┘                                 (Presigned URL)  ▼                  ▼ (WS Binario AOI)
               │                                                                ┌──────────────────┐  ┌──────────────────────────┐
               └─────────────────── Subida directa (surface_masked=1) ────────▶ │  Cloudflare R2   │  │ Browser (@crystaltides/  │
                                                                                │ crystaltides-    │  │  client) /map            │
                                                                                │ assets/map/      │  │ ├─ WebGL2 (Three 0.187)  │
                                                                                └──────────────────┘  │ ├─ Pool 2-4 Web Workers  │
                                                                                                      │ │  └─ Rust→WASM (1 LOD)  │
                                                                                                      │ └─ PlayerObject + HUD    │
                                                                                                      └──────────────────────────┘
```

### 2. Protocolo Binario en el Wire (`CM v1`)

Formato binario propio little-endian, sin _codegen_ en Java y con decodificación _zero-copy_ en Rust→WASM:

| Offset | Campo              | Tipo      | Descripción                                                                                              |
| :----- | :----------------- | :-------- | :------------------------------------------------------------------------------------------------------- |
| `0`    | `magic`            | `[u8; 2]` | Bytes literales `b"CM"` (`0x4D43` en LE)                                                                 |
| `2`    | `version`          | `u8`      | `0x01`                                                                                                   |
| `3`    | `msg_type`         | `u8`      | Tipo de frame (ver tabla abajo)                                                                          |
| `4`    | `flags`            | `u8`      | Bit 0: `compressed_lz4`, Bit 1: `staff_only` (solo v2c), Bit 2: `surface_masked`                         |
| `5`    | `dimension`        | `u8`      | `0`: Overworld, `1`: Nether (`Y < 122`), `2`: End                                                        |
| `6`    | `seq_or_tick`      | `u32`     | Secuencia monotónica / tick del servidor                                                                 |
| `10`   | `payload_len`      | `u32`     | Longitud en bytes del payload comprimido                                                                 |
| `14`   | `uncompressed_len` | `u32`     | Tamaño descomprimido esperado; validado `<= MAX_UNCOMPRESSED[msg_type]` antes de allocar (anti-LZ4 bomb) |
| `18`   | `payload`          | `[u8]`    | Cuerpo comprimido con LZ4                                                                                |

**Reglas de codificación:** Todo `varint` usa **unsigned LEB128 (`<= 5` bytes, `u32`)**. Los IDs de bloque son **globales** respecto a `palette-manifest.json` identificado por `palette_epoch: u32` (hash del manifiesto).

**Tipos de mensaje (`msg_type`):**

- `0x01` **`CHUNK_SECTION_SNAPSHOT`** (usado en archivos `.cm1` de R2 y resync puntual): `(palette_epoch: u32, chunk_x: i32, section_y: i8, chunk_z: i32, bits_per_entry: u8, palette_len: u16, palette_ids: [varint], bit_packed_blocks: [u8])`. Si `bits_per_entry == 0`, la sección es uniforme con `palette_ids[0]` (`bit_packed_blocks` vacío). Orden de ejes: `YZX` (`(y << 8) | (z << 4) | x`).
- `0x02` **`BLOCK_DELTA_BATCH`** (`2–5 Hz` por sección `16³`): `(palette_epoch: u32, chunk_x: i32, section_y: i8, chunk_z: i32, count: u16, entries: [(packed_xyz: u16, global_palette_id: varint)])`, con `packed_xyz = (y << 8) | (z << 4) | x`.
- `0x03` **`ENTITY_FRAME`** (`5–10 Hz`): `(server_ts_ms: u64, player_count: u16, players: [(uuid_msb: u64, uuid_lsb: u64, x_q: i32, y_q: i32, z_q: i32, yaw_u8: u8, pitch_u8: u8, state_flags: u8)])`. Coordenadas absolutas `i32` cuantizadas a `1/32` de bloque; `state_flags`: bit 0 `sneaking`, bit 1 `swinging`, bit 2 `gliding`, bit 3 `pvp_tagged`.
- `0x04` **`WORLD_ENV_SYNC`**: `(world_time: i64, rain_level: u8, thunder_level: u8)` (enviado al cambiar o cada 30 s).
- `0x05` **`AOI_SUBSCRIBE` (Cliente → Broker)**: `(dimension: u8, center_cx: i32, center_cz: i32, radius_chunks: u8, mode: u8)` (`mode: 0 = public`, `1 = staff_ticket` en v2c).
- `0x06` **`OVERLAY_EVENT` (v2b)**: `(overlay_type: u8, json_len: u16, utf8_json: [u8])` para difusión desde servidor hacia clientes AOI (los _pings_ del cliente entran primero vía HTTP `POST /api/map/ping`).

### 3. Módulo de Servidor: `CrystalMapModule` (`plugins/crystalcore`)

- **Captura única por sección _dirty_:** Listeners Bukkit (`BlockBreakEvent`, `BlockPlaceEvent`, `BlockExplodeEvent`, `EntityExplodeEvent`, `StructureGrowEvent`, `BlockFromToEvent`) registran coordenadas modificadas en un `Set` por sección `16³` (sin usar `PacketEvents` para evitar duplicación `N×` por jugador en Netty). Un _scheduler_ cada `200–500 ms` (`2–5 Hz`) lee el estado final y emite `BLOCK_DELTA_BATCH`.
- **Snapshots y disyuntor:** Las capturas de `ChunkSnapshot` para subir `.cm1` a R2 (vía _presigned URL_ o endpoint de subida directa) tienen tope de `2–4 chunks/tick`. El disyuntor lee `plugin.getServer().getAverageTickTime()` directamente en `CrystalMapModule`: si `MSPT > 35 ms` o `TPS < 19.0`, pausa el envío de terreno hasta que `MSPT <= 30 ms` y `TPS >= 19.5` durante `5 s` consecutivos.
- **Scrubber Anti-Grief (`MapScrubber`):** Antes de serializar cualquier payload público (`flags.surface_masked = 1`, `flags.staff_only = 0`):
  1. **Overworld y End:** usa los _skylight nibbles_ precalculados del chunk. Expone bloques con `skylight >= 4` (o adyacentes a aire con `skylight >= 4`) y reemplaza cualquier bloque oculto por sólido (`minecraft:stone` / `minecraft:deepslate`, nunca aire) para evitar agujeros X-ray en acantilados o borrado bajo puentes.
  2. **Nether:** corta bajo techo de bedrock (`Y < 122`) exponiendo solo bloques adyacentes a aire/lava dentro de la banda visible y rellenando cavidades internas con `minecraft:netherrack`.
  3. **Contenedores:** reemplaza `chest`, `barrel`, `shulker_box`, tolvas y bloques de almacenamiento de mods por `crystalmap:masked_container` sin NBT.
  4. **Jugadores:** excluye en origen a `vanish`, espectador o `/map stealth`; aplica _delay_ (`15–30 s`) o redondeo de chunk (`16×16`) fuera de zonas seguras y en combate PvP (leído del gestor de regiones/combate configurado en `crystalmap:`).
- **Uplink único:** Añade `sendBinaryFrame(byte[] payload)` a `WebBridgeModule` hacia `/ws/bridge` (manteniendo compatibilidad de ruta `/` en `websocketService.ts` hasta actualizar `config.yml`).

### 4. Broker en OCI (`/ws/map`) y Snapshots en R2

- **Separación de rutas WebSocket (`apps/web-server/services/websocketService.ts`):** Enrutar en `server.on('upgrade')`:
  - `/ws/bridge` (y `/` legado para compatibilidad de despliegue): uplink autenticado de `CrystalCore` con `MAX_PAYLOAD_BYTES = 131072` (`128 KB`).
  - `/ws/map`: broker público para navegadores con `MAX_PAYLOAD_BYTES = 4096` (`4 KB` para `AOI_SUBSCRIBE`).
- **Control de memoria y _backpressure_ (`768 MB` RAM):**
  - Suscripción AOI por `(dimension, chunk_x, chunk_z)` y tope de `3 conexiones WS por IP` usando `CF-Connecting-IP`.
  - `drop-oldest` aplica **únicamente** a `0x03 ENTITY_FRAME` y `0x04 WORLD_ENV_SYNC`. Si un cliente supera `bufferedAmount > 256 KB` al recibir deltas de terreno (`0x02`), el broker cierra su socket con código `4008 (Slow Consumer)` para forzar reconexión y recarga limpia desde R2.
  - No corre ningún job de compactación ni almacenamiento de snapshots dentro de `crystaltides-api`.
- **Cloudflare R2 (`crystaltides-assets/map/`):** Almacena únicamente payloads ya procesados por `MapScrubber` (`surface_masked = 1`, prohibido subir `staff_only = 1`). En v1 guarda el último snapshot por región (`snapshots/latest/<dim>/<rx>_<rz>.cm1`) y la paleta Vanilla/tintes (`palette-manifest.json`).

### 5. Motor Cliente: Rust→WASM + Pool de Web Workers + Three.js `0.187.0`

- **Crate `crates/crystalmap-wasm` (`wasm-pack build --target web --out-dir ../../apps/web-client/src/wasm/crystalmap`):**
  - `lib.rs`: bindings `wasm-bindgen` expuestos al Worker.
  - `codec.rs`: decodificación _zero-copy_ de `CM v1` + validación `uncompressed_len` + descompresión LZ4.
  - `mesher.rs`: _greedy meshing_ + _face culling_ + iluminación básica en un solo LOD, generando buffers intercalados cuantizados (`Int16`/`Uint8`, `12–16 bytes/vértice`) devueltos vía `ArrayBuffer` transferibles (**sin `SharedArrayBuffer` ni `COOP/COEP`**).
- **Orquestación en `apps/web-client/src/pages/Map.tsx`:**
  - Un único `THREE.WebGLRenderer` (`WebGL2`), limpiado obligatoriamente con `disposeThreeContext({ renderer, scene, mixer, container })` de `apps/web-client/src/utils/threeDispose.ts` al desmontar `/map`, más manejador `webglcontextlost`.
  - Presupuesto LRU de geometría GPU (`128 MB` móvil / `384 MB` escritorio).
  - `EntityInterpolator.ts` reutiliza únicamente `PlayerObject` / cargador de texturas de `skinview3d` dentro de la escena única de `MapEngine.ts` (prohibido instanciar `SkinViewer` con renderer propio).
  - Caché de snapshots estáticos vía `apps/web-client/src/utils/r2AssetCache.ts` (`CacheStorage`) y UI React 19 con `useSEO` e internacionalización simétrica ES/EN (`locales/es`, `locales/en`).

### 6. Phased Roadmap (v2+ — Fuera del Alcance v1)

- **v2a (Visuales y 136 Mods):** Compilador offline `buildMapAtlas.ts` segmentado por hash (`vanilla`, `mods-<hash>`, `ia-nexo-<hash>`) con flag `non_greedy: true` para `NoteBlock`/`Tripwire`, encoder `toktx`/`basisu`, `basis_transcoder.{js,wasm}` en `public/basis/` y soporte `.ktx2` en `r2AssetCache.ts`; `LOD0–LOD3`, partículas locales, shaders día/noche/clima, `WebGPU` opt-in (`VITE_ENABLE_WEBGPU_MAP`) y caché local `opfs.rs`.
- **v2b (Social y Overlays — requiere `Drasl`):** Pings interactivos vía `POST /api/map/ping` (`Zod <= 64` chars, sin URLs, `linked_accounts`, `1 / 30 s`, difusión `0x06`), modelos `.glb` de `BossTelemetry`, `Speedruns`, `Periódico/Orion IA`, `El Pulso`, `/bolsa`, _heatmap_ 24h `16×16` y anillos `Simple Voice Chat` _opt-in_ (añadiendo su API al `pom.xml`).
- **v2c (Time-Lapse y Moderación — requiere `TOTP_ENCRYPTION_KEY`):** Compactación histórica `.cm2` (`deltas/30d/`, `keyframes/weekly/`) ejecutada fuera de `crystaltides-api`, capa `STAFF` X-Ray mediante `POST /api/map/staff-ticket` + permiso `'map.staff_view'` en `packages/shared/src/permissions.ts` + registro en `system_logs`, y dimensiones de mods (`Deeper Darker`).

## Alternatives Considered

### Alternative A: WASM embebido en la JVM del servidor (`Chicory` o `Wasmtime` JNI) y _Greedy Meshing_ en el plugin

- **Pros:** Centraliza la lógica de voxelización en un único artefacto `.wasm` junto al plugin y reduce triangulación en el navegador.
- **Cons:** `Chicory` rinde por debajo de Java JIT en bucles de vóxeles y suma copias en heap; `Wasmtime`/JNI expone la JVM de Youer a _segfaults_ nativos; enviar mallas trianguladas por FRP multiplica el tráfico de subida frente a secciones paletizadas LZ4.
- **Reason for Rejection:** Rechazado por el autor: proteger TPS/GC en la laptop y ancho de banda en FRP ejecutando Rust→WASM en Web Workers del navegador.

### Alternative B: Mundo 3D completo en vivo y streaming crudo a 20 TPS

- **Pros:** Fidelidad máxima para cualquier bloque subterráneo o movimiento sin interpolación.
- **Cons:** Convierte el mapa público en X-ray de menas/cofres/bases, facilita _stream-sniping_ PvP y satura FRP junto con `crystaltides-api` (`768 MB` RAM).
- **Reason for Rejection:** Rechazado por el autor: proteger supervivencia (`skylight >= 4`, contenedores enmascarados, `/map stealth` y _delay_ PvP) con deltas `2–5 Hz` y jugadores `5–10 Hz`.

### Alternative C: Plugin standalone (`plugins/crystalmap`) separado de `CrystalCore`

- **Pros:** Desacopla el ciclo de despliegue respecto a `CrystalCore`.
- **Cons:** Obliga a duplicar `WebBridgeModule`, perfiles y telemetría o mantener una API puente entre JARs.
- **Reason for Rejection:** Rechazado por el autor: implementar `CrystalMapModule` dentro de `plugins/crystalcore` reutilizando `WebBridgeModule` y `CrystalProfile`.

### Alternative D: Geometría JSON 3D completa de 136 mods (`ItemsAdder`/`nexo`) desde v1

- **Pros:** Representación exacta de muebles y bloques no cúbicos desde el día uno.
- **Cons:** Exige descargar y mantener modelos complejos en VRAM móvil (`128 MB`) o usar _reflection_ en runtime.
- **Reason for Rejection:** Rechazado por el autor: usar paleta Vanilla + cubo tintado en v1 y diferir el atlas `.ktx2` segmentado a v2a.

### Alternative E: Subdominio dedicado `map.crystaltidessmp.net` con `COOP/COEP` y `SharedArrayBuffer`

- **Pros:** Habilita _threads_ WASM con memoria compartida.
- **Cons:** Añade despliegue separado y bloquea recursos externos (avatares, analytics, popups OAuth) bajo `COOP/COEP`.
- **Reason for Rejection:** Rechazado por el autor: montar en `/map` de `apps/web-client` con pool de Dedicated Workers y `ArrayBuffer` transferibles.

### Alternative F: Broker en Cloudflare Durable Objects o Supabase Realtime Broadcast

- **Pros:** Descarga por completo el tráfico WS de la VM de OCI.
- **Cons:** Suma un runtime fuera de OCI/Express o choca con cuotas y envoltura JSON de Supabase Realtime sobre frames binarios.
- **Reason for Rejection:** Rechazado por el autor: mantener `/ws/map` en `apps/web-server` con AOI y `4008 Slow Consumer`, y servir snapshots `.cm1` desde Cloudflare R2.

### Alternative G: Protobuf o FlatBuffers como formato en el wire

- **Pros:** Esquemas autogenerados multi-lenguaje.
- **Cons:** `protobuf-java` añade peso al _fat JAR_ y presión de GC en JVM; FlatBuffers exige `flatc` en build.
- **Reason for Rejection:** Rechazado por el autor: usar protocolo binario `CM v1` con header de 18 bytes, LZ4 y `varint` LEB128.

---

## Non-Functional Requirements

### 1. Security & Privacy

| Amenaza                              | Vector de Ataque                                                                        | Mitigación Obligatoria                                                                                                                                                                                                  |
| :----------------------------------- | :-------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **X-Ray de cuevas y menas**          | Inspección de secciones o cámara subterránea en mapa público.                           | Overworld/End: exponer solo bloques con `skylight >= 4` y rellenar ocultos con sólido (`stone`/`deepslate`). Nether: cortar en `Y < 122` con adyacencia local y rellenar con `netherrack` (`flags.surface_masked = 1`). |
| **Saqueo de bases y cofres**         | Rastreo de deltas al colocar `chest`, `barrel`, `shulker_box` o almacenamiento de mods. | Reemplazo en origen por `crystalmap:masked_container` sin metadatos NBT.                                                                                                                                                |
| **Stream-sniping en PvP**            | Uso de coordenadas `5–10 Hz` para emboscar en Wild/Nether/End.                          | `/map stealth` persistido en `CrystalProfile` + _delay_ (`15–30 s`) o redondeo `16×16` fuera de zonas seguras y en combate PvP.                                                                                         |
| **Fuga de Staff en `vanish`**        | Exposición de administradores invisibles o en espectador.                               | Exclusión dura en `CrystalMapModule` antes de construir `ENTITY_FRAME`.                                                                                                                                                 |
| **DoS de WebSocket sobre OCI/FRP**   | Saturación de `crystaltides-api` (`768 MB`) o enlace FRP.                               | Uplink único `laptop → OCI`, `3 conns/IP` (`CF-Connecting-IP`), AOI culling, `drop-oldest` en entidades y cierre `4008` cuando `bufferedAmount > 256 KB` en terreno.                                                    |
| **Privacidad de R2 público**         | Descarga directa de blobs sin máscara desde `cdn.crystaltidessmp.net`.                  | R2 recibe exclusivamente snapshots `.cm1` con `surface_masked = 1`; prohibido subir `staff_only = 1`.                                                                                                                   |
| **Gating v2b/v2c (`Drasl` / `2FA`)** | Suplantación pre-Drasl o acceso `STAFF` sin `TOTP_ENCRYPTION_KEY`.                      | _Pings_ web (v2b) bloqueados hasta `Drasl` activo; capa `STAFF` (v2c) _fail-closed_ si 2FA devuelve `503`, vía ticket HTTP + `'map.staff_view'` + registro _append-only_ en `system_logs`.                              |

### 2. Performance, VRAM & Bandwidth

- **Youer (`laptop`):** `< 1 ms/tick` promedio en hilo principal; máximo `2–4 ChunkSnapshot/tick`; disyuntor activo si `MSPT > 35 ms` o `TPS < 19.0`, recuperación si `MSPT <= 30 ms` y `TPS >= 19.5` durante `5 s`.
- **Cliente Web (`/map`):** `<= 16.6 ms/frame` en escritorio (`<= 33.3 ms/frame` en móvil con radio 8 chunks); vértices cuantizados `12–16 bytes/vértice`; LRU GPU `128 MB` (móvil) / `384 MB` (escritorio); contexto único WebGL2 limpiado con `disposeThreeContext`.
- **OCI (`crystaltides-api`):** RSS `< 700 MB` (bajo límite `768 MB`), sin crecimiento monótono ni swap thrashing.

### 3. Rollout & Rollback

- **Feature Flag:** `modules.CrystalMap: false` por defecto en `plugins/crystalcore/src/main/resources/config.yml` hasta validar en `dev.crystaltidessmp.net`.
- **Rollback real (`BlueMap` eliminado el 2026-12-25):** apagar `modules.CrystalMap: false` en `config.yml` para detener el uplink de Youer y dejar `/map` operando en _"Offline / Modo Archivo"_ desde los snapshots `.cm1` en R2 (o deshabilitar la ruta si se requiere). Reinstalar `BlueMap` solo es posible restaurando desde `F:\CrystalTides-Server-Backups\`.

---

## Additional Resources

_(Nota: los documentos del Vault Obsidian son referencias externas al repositorio `crystaltides`.)_

- [Decisión Arquitectura - Engine 3D CrystalMap.md](file:///c:/Users/nacho/Desktop/Abyssal%20Throughts/Abyssal%20Throughts/30%20-%20Permanent/10%20-%20Architecture/Decisi%C3%B3n%20Arquitectura%20-%20Engine%203D%20CrystalMap.md)
- [Tablero de Mando.md](file:///c:/Users/nacho/Desktop/Abyssal%20Throughts/Abyssal%20Throughts/40%20-%20Projects/CrystalTidesSMP/Management/Tablero%20de%20Mando.md)
- [Runbook_Actualizacion_Modpack_Youer_Plugins.md](file:///c:/Users/nacho/Desktop/Abyssal%20Throughts/Abyssal%20Throughts/40%20-%20Projects/CrystalTidesSMP/Technical/Runbook_Actualizacion_Modpack_Youer_Plugins.md)
- [01_P1_Frontend_WebGL_Optimization_and_Asset_Cache.md](file:///c:/Users/nacho/Desktop/Abyssal%20Throughts/Abyssal%20Throughts/40%20-%20Projects/CrystalTidesSMP/Management/Improvements/01_P1_Frontend_WebGL_Optimization_and_Asset_Cache.md)

---

## Detailed Implementation Plan

_(Alcance de implementación inmediata: **v1 MVP Mapa en Vivo**. Los artefactos de v2a–v2c se planifican al habilitar cada fase.)_

### Target Files to Create/Modify (v1)

#### 1. `plugins/crystalcore/pom.xml` (Modify)

- **Type / Scope:** Maven Build Configuration (Java 21).
- **Proposed Changes:** Agregar `org.lz4:lz4-java:1.8.0` para compresión LZ4 en `MapBinaryCodec`, sin añadir `protobuf-java`, `packetevents-spigot` ni runtimes WASM.

#### 2. `plugins/crystalcore/src/main/resources/config.yml` & `plugin.yml` (Modify)

- **Type / Scope:** Plugin Configuration.
- **Proposed Changes:** Añadir booleano `modules.CrystalMap: false` (siguiendo el esquema plano PascalCase de `ModuleManager`) y el bloque raíz `crystalmap:` (`tick-interval-ms: 250`, `entity-hz: 10`, `mspt-breaker: 35.0`, `mspt-recover: 30.0`, `mspt-recover-sec: 5`, `pvp-delay-sec: 20`, `nether-ceiling-y: 122`, `max-snapshots-per-tick: 4`, `snapshot-upload-url`, `safe-regions: ["spawn"]`). Actualizar `webbridge.websocket-url` a `wss://api.crystaltidessmp.net/ws/bridge` y registrar `/map` en `plugin.yml`.

#### 3. `plugins/crystalcore/src/main/java/com/crystaltides/core/modules/{CrystalMapModule.java,WebBridgeModule.java,ProfileModule.java}` (Create / Modify)

- **Type / Scope:** Java Plugin Modules (`CrystalModule`).
- **Proposed Changes:**
  - `CrystalMapModule.java` (Create): capturar eventos Bukkit (`BlockBreakEvent`, `BlockPlaceEvent`, `BlockExplodeEvent`, `EntityExplodeEvent`, `StructureGrowEvent`, `BlockFromToEvent`) en un `Set` de secciones `16³` _dirty_, emitir `BLOCK_DELTA_BATCH` a `2–5 Hz`, muestrear jugadores a `5–10 Hz`, aplicar _circuit breaker_ leyendo `plugin.getServer().getAverageTickTime()`, y subir `.cm1` por región a R2 vía HTTP _presigned URL_ (fuera de OCI).
  - `WebBridgeModule.java` (Modify): exponer `public boolean sendBinaryFrame(byte[] payload)` sobre `Java-WebSocket`.
  - `ProfileModule.java` (Modify): persistir y cargar `map_stealth` en MariaDB.

#### 4. `plugins/crystalcore/src/main/java/com/crystaltides/core/map/{MapScrubber.java,MapBinaryCodec.java}` (Create)

- **Type / Scope:** Java Map Sanitizer & Wire Serializer.
- **Proposed Changes:** `MapScrubber` aplica visibilidad `skylight >= 4` + reemplazo sólido (`stone`/`deepslate`), banda Nether `Y < 122`, reemplazo `crystalmap:masked_container`, exclusión dura de `vanish`/espectador/`map_stealth` y _delay_/redondeo PvP. `MapBinaryCodec` serializa frames `CM v1` (header 18B con `magic = "CM"` y `uncompressed_len`, `varint` LEB128, LZ4).

#### 5. `plugins/crystalcore/src/main/java/com/crystaltides/core/{CrystalCore.java,profile/CrystalProfile.java,commands/MapCommand.java}` (Create / Modify)

- **Type / Scope:** Profile Field, Command & Module Registration.
- **Proposed Changes:** Añadir campo booleano `mapStealth` en `CrystalProfile.java` (más migración SQL MariaDB `ALTER TABLE ... ADD COLUMN map_stealth TINYINT(1) NOT NULL DEFAULT 0`), implementar `/map stealth` en `MapCommand.java` y registrar módulo + comando en `CrystalCore.java`.

#### 6. `crates/crystalmap-wasm/Cargo.toml` & `crates/crystalmap-wasm/src/{lib.rs,codec.rs,mesher.rs}` (Create)

- **Type / Scope:** Rust→WASM Crate (`wasm-pack build --target web --out-dir ../../apps/web-client/src/wasm/crystalmap`).
- **Proposed Changes:**
  - `lib.rs`: bindings `wasm-bindgen` (`decode_frame`, `build_section_mesh`) consumidos por el Worker.
  - `codec.rs`: decodificación _zero-copy_ de `CM v1`, validación `uncompressed_len <= MAX_UNCOMPRESSED` y descompresión LZ4.
  - `mesher.rs`: _greedy meshing_ + _face culling_ en 1 LOD sobre paleta Vanilla/cubo tintado con salida en `ArrayBuffer` transferible (`12–16 bytes/vértice`).

#### 7. `apps/web-server/services/{websocketService.ts,mapBrokerService.ts}` (Modify / Create)

- **Type / Scope:** Express 5 / `ws` Broker (`@crystaltides/server`).
- **Proposed Changes:** Enrutar en `server.on('upgrade')` de `websocketService.ts`: `/ws/bridge` (y `/` legado) con `MAX_PAYLOAD_BYTES = 131072` (`128 KB`) vs `/ws/map` con `MAX_PAYLOAD_BYTES = 4096`. Implementar `mapBrokerService.ts` con salas AOI por `(dimension, chunk_x, chunk_z)`, límite `3 conns/IP` vía `CF-Connecting-IP`, `drop-oldest` solo en `0x03`/`0x04` y cierre `4008 (Slow Consumer)` si `bufferedAmount > 256 KB` en `0x02`.

#### 8. `apps/web-server/{app.ts,routes/mapRoutes.ts}` (Modify / Create)

- **Type / Scope:** REST Bootstrap Endpoint (`@crystaltides/server`).
- **Proposed Changes:** Montar `mapRoutes.ts` en `app.ts` exponiendo `GET /api/map/bootstrap` (estado live/offline, `palette_epoch`, URL base `https://cdn.crystaltidessmp.net/map/`).

#### 9. `apps/web-client/src/workers/mapWorker.ts` & `apps/web-client/src/services/map/{MapEngine.ts,ChunkMeshManager.ts,EntityInterpolator.ts,MapWsClient.ts}` (Create)

- **Type / Scope:** Frontend WASM Worker Pool & Three.js `0.187.0` (`@crystaltides/client`).
- **Proposed Changes:**
  - Pool de 2–4 Web Workers cargando `src/wasm/crystalmap` con `ArrayBuffer` transferibles y snapshots cacheados vía `apps/web-client/src/utils/r2AssetCache.ts`.
  - `MapEngine.ts`: instancia única de `THREE.WebGLRenderer` (`WebGL2`), cámara _Freecam_ / _Follow-Player_, liberación vía `disposeThreeContext({ renderer, scene, mixer, container })` (`apps/web-client/src/utils/threeDispose.ts`) y manejo de `webglcontextlost`.
  - `ChunkMeshManager.ts`: presupuesto LRU de VRAM (`128 MB` móvil / `384 MB` escritorio).
  - `EntityInterpolator.ts`: interpolación `lerp`/Hermite por frame de `requestAnimationFrame` sobre `5–10 Hz` usando `PlayerObject` de `skinview3d` dentro de la escena única.
  - `MapWsClient.ts`: conexión a `wss://api.crystaltidessmp.net/ws/map` (o `/ws/map` si se enruta en Caddy) con manejo de reconexión ante código `4008`.

#### 10. `apps/web-client/src/{pages/Map.tsx,components/Map/MapHud.tsx,locales/es/...,locales/en/...}` (Modify / Create)

- **Type / Scope:** React 19 UI & i18n ES/EN (`@crystaltides/client`).
- **Proposed Changes:** Reemplazar el `<iframe>` de `Map.tsx` por `MapEngine` manteniendo `useSEO`; crear `MapHud.tsx` (selector de dimensión, lista de jugadores, botón _Follow-Player_, indicador _Live / Modo Archivo_ conectado a `/api/server/status`) con claves `map.*` simétricas en español e inglés.

#### 11. `deploy/nginx/nginx.conf` & `deploy/oracle-cloud/Caddyfile` (Modify)

- **Type / Scope:** Edge Proxy & CSP Configuration.
- **Proposed Changes:** En `nginx.conf` (contenedor estático detrás de Caddy): añadir `'wasm-unsafe-eval'` a `script-src`, `https://cdn.crystaltidessmp.net` a `connect-src`, y `wasm` al bloque de caché inmutable con MIME `application/wasm`. En `Caddyfile`: verificar `reverse_proxy /ws/map` hacia `crystaltides-api:3001` con cabeceras `Upgrade`/`Connection` y `CF-Connecting-IP` (si se usa el dominio principal en lugar de `api.crystaltidessmp.net`).

### Verification Plan

- **Compilation/Build:**
  - `mvn -f plugins/crystalcore/pom.xml test-compile package`
  - `wasm-pack build crates/crystalmap-wasm --target web --release --out-dir ../../apps/web-client/src/wasm/crystalmap`
  - `cargo test --manifest-path crates/crystalmap-wasm/Cargo.toml`
  - `pnpm --filter @crystaltides/server build && pnpm --filter @crystaltides/client build`
- **Unit & Property Tests:**
  - Java (JUnit 5): `MapScrubber` (`skylight >= 4`, relleno sólido, banda Nether `Y < 122`, ocultamiento de `vanish`/contenedores, disyuntor `MSPT > 35` y histéresis `<= 30`) y `MapBinaryCodec` (roundtrip LZ4, `magic = "CM"`, `uncompressed_len`).
  - Rust (`cargo test`): roundtrip `CM v1`, rechazo de payloads con `uncompressed_len > MAX_UNCOMPRESSED` (anti-LZ4 bomb), _greedy meshing_ en secciones vacías/llenas/ajedrezadas.
  - TypeScript (`vitest`): enrutamiento `/ws/bridge` vs `/ws/map`, AOI culling, límite `3 conns/IP`, `drop-oldest` solo en entidades, cierre `4008` en terreno y LRU VRAM.
- **Static Analysis & Linting:**
  - `pnpm --filter @crystaltides/client lint && pnpm --filter @crystaltides/client lint:fast && pnpm --filter @crystaltides/client exec tsc --noEmit`
  - `pnpm --filter @crystaltides/server lint && pnpm --filter @crystaltides/server lint:fast && pnpm --filter @crystaltides/server exec tsc --noEmit`
  - Validación de proxy: `nginx -t` y `caddy validate --config deploy/oracle-cloud/Caddyfile`.
- **E2E / Integration & Load:**
  - Playwright en `/map`: carga de snapshot offline desde mock R2, verificación de ausencia de `CONTEXT_LOST_WEBGL` y limpieza de contexto al navegar fuera de `/map`.
  - Prueba de carga sobre `crystaltides-api` (`768 MB` límite en Docker) simulando 50–100 clientes WS concurrentes con AOI dinámico, manteniendo RSS `< 700 MB`, sin crecimiento monótono tras estabilización, ni OOM ni uso de swap.

---

_Drafted with EGM_
