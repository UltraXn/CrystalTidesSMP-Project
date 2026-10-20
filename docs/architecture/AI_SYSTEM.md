# Sistema de IA de CrystalTides: Orion como game master

- **Estado:** borrador para revisar (2026-10-19). Las secciones marcadas ⏳ esperan decisiones de lore o
  de Orion.
- **Decisión de fondo:** **Orion** (el agente OrionXn que corre en la VM de Oracle) pasa a ser el
  administrador y game master de CrystalTides. El Dungeon Master, el Cronista y el Oráculo son facetas
  suyas.
- **Documento hermano:** el diseño completo, con diagramas e ideas futuras, está en el vault de Obsidian:
  `40 - Projects/CrystalTidesSMP/Management/Plan de Arquitectura - IA Crystal Intelligence Loop.md`.
  Este documento, junto al código, manda en el estado y en los criterios de aceptación.

## 1. Orion y sus facetas

| Faceta                     | Produce                                              | Código base                                | Estado                                      |
| :------------------------- | :--------------------------------------------------- | :----------------------------------------- | :------------------------------------------ |
| **Dungeon Master**         | 3 misiones diarias                                   | `apps/web-server/services/questService.ts` | Código hecho, **nunca se ejecuta solo**     |
| **Cronista de las Killus** | Edición diaria del periódico                         | `newspaperService.ts`                      | Código hecho, **nunca se ejecuta solo**     |
| **Oráculo de Calamidades** | Encuesta de jefes del fin de semana                  | `aiPollService.ts`                         | Código hecho, **nunca se ejecuta solo**     |
| **Administrador**          | Ayuda al staff: tickets, avisos, estado del servidor | —                                          | Sin código                                  |
| **Director de NPCs**       | Voz de los NPCs del juego                            | —                                          | Sin código; decisiones tomadas (§6, fase 6) |

**Reparto:** Orion propone y dirige; el web-server valida y ejecuta. La generación, la validación, las
recompensas y la persistencia siguen en `apps/web-server`. Orion las usa a través del **MCP Game
Director** (sus herramientas), revisa los borradores con el staff en Discord y anuncia lo publicado.

## 2. Reglas comunes

Un cambio que rompa una de estas reglas es un bug.

1. **El LLM nunca decide la economía.** KilluCoins, multiplicadores y drops los calcula el servidor con
   tablas deterministas. El modelo solo elige de enumeraciones (tipo, dificultad, jefe).
2. **Solo hechos verificados.** Mobs, ítems, ubicaciones y coordenadas salen del manifiesto o del RAG,
   con su ID exacto (`cataclysm:ignis`).
3. **Toda salida se valida.** Esquemas Zod en `@crystaltides/shared`; si no valida, plantilla
   determinista. Nunca `JSON.parse` sin esquema.
4. **Una sola fuente de reglas de lore.** ⏳ `services/prompts/loreRules.ts`, importado por todos los
   prompts; los ejemplos _few-shot_ también las cumplen.
5. **Lo que escriben los jugadores es dato, no instrucción.** Aislado entre delimitadores; el prompt
   prohíbe obedecerlo.
6. **Privacidad primero.** ⏳ Solo jugadores que acepten salir en el periódico; nada de su vida fuera del
   servidor.
7. **Lo oficial lo aprueba una persona.** Orion presenta los borradores al staff y solo se publica lo
   aprobado.
8. **Una sola cadena de proveedores**, sin modelos retirados. El modelo de NPCs entra como un proveedor
   más detrás de OmniRoute.
9. **Dos modos, dos permisos.** Como game master, Orion no usa `!exec` ni su API de sistema: solo las
   herramientas del MCP, con una credencial propia de alcance limitado y niveles de riesgo.
10. **Dos modos, dos memorias.** Como game master, Orion solo consulta el lore y el RAG de CrystalTides,
    nunca el resto del vault.
11. **Nada sin salvaguardas ante jugadores.** El nivel `llama.cpp` con Hermes _abliterated_ no responde a
    jugadores ni redacta contenido público.
12. **Todo queda auditado** en `gm_audit_log`: quién, qué herramienta, cuándo y con qué resultado.

## 3. Arquitectura

```mermaid
flowchart TB
    subgraph OCI["VM de Oracle"]
        Orion["Orion (modo game master)"] --> Omni["OmniRoute"]
    end
    subgraph GCP["Cloud Run"]
        MCP["MCP Game Director"] --> WS["web-server: generación, validación,<br/>recompensas, RAG, colas, persistencia"]
    end
    Sched["Cloud Scheduler"] --> WS
    Orion -- "herramientas acotadas" --> MCP
    WS <-- "CrystalBridge" --> CC["CrystalCore"]
    Orion <--> Staff["Discord #staff (aprobación)"]
    WS --> Pub["Web · Launcher · /misiones · Discord"]
```

## 4. Estado real del código

| Pieza                                                   | Dónde                                                        | Estado                                                                     |
| :------------------------------------------------------ | :----------------------------------------------------------- | :------------------------------------------------------------------------- |
| Cadena de LLM (Gemini → Groq → OpenRouter → plantillas) | `apps/web-server/services/llmFallbackPipeline.ts`            | Funciona; la lista de Gemini incluye modelos 1.5 retirados                 |
| Prompts                                                 | `apps/web-server/services/prompts/`                          | Existen, pero divergen del diseño (§5)                                     |
| Servicios                                               | `questService.ts`, `newspaperService.ts`, `aiPollService.ts` | Funcionan a mano (`POST /api/ai/generate-*`, admin)                        |
| Cron                                                    | `aiCronService.ts`                                           | `startAICronJobs()` **no se llama en ningún sitio**                        |
| RAG                                                     | `ragService.ts` + migraciones 005 y 007                      | Funciona; embeddings Gemini 3072d sin índice vectorial                     |
| Recolector de Discord                                   | `apps/discord-bot/src/services/discordGossipWatcher.ts`      | Guarda todo lo de los canales sociales; sin opt-in ni filtro de reacciones |
| Eventos de bosses                                       | `plugins/crystalcore/.../AIEventStreamModule.java`           | Funciona, con whitelist de bosses                                          |
| Tablas                                                  | `apps/web-server/migrations/006_ai_intelligence_loop.sql`    | Existen; las migraciones están repartidas en dos carpetas                  |
| Orion                                                   | Repositorio OrionXn (VM de Oracle)                           | Existe como asistente; falta el modo game master                           |
| MCP Game Director                                       | —                                                            | No existe                                                                  |
| Reclamo de recompensas                                  | —                                                            | No existe en web-server ni en el plugin                                    |

## 5. Contradicciones resueltas

| Tema                             | Vault                                                         | Código                                                           | Decisión                                                                                   |
| :------------------------------- | :------------------------------------------------------------ | :--------------------------------------------------------------- | :----------------------------------------------------------------------------------------- |
| Quién dirige                     | Agentes independientes                                        | Agentes independientes                                           | **Orion**, con los agentes como facetas                                                    |
| Recompensas de misiones          | Las calcula el servidor                                       | El LLM devuelve `reward_kc` y se guarda sin validar              | **Servidor** (regla 1)                                                                     |
| Multiplicadores de encuestas     | Del LLM                                                       | Texto libre que nada aplica                                      | **Servidor**, de una lista cerrada                                                         |
| Periodista                       | Dos etapas: curador de memes (catálogo TOON de 29) y redactor | Una etapa; memes de una búsqueda RAG fija (siempre los mismos 3) | **Dos etapas** con el catálogo                                                             |
| Regla anti-alucinación del juego | En el prompt                                                  | Falta en el periodista                                           | **En todos**                                                                               |
| Ritmo del Dungeon Master         | Tensión alta/baja por filtro de Kalman                        | `FAST/BALANCED/SLOW` sin datos de entrada                        | **Tensión alta/baja** con un agregado de 24 h; Kalman solo para un director en tiempo real |
| Número de misiones               | Exactamente 3                                                 | 2 a 4                                                            | **3**                                                                                      |
| Modificador de mundo             | Enum de gamerules                                             | Texto libre, no se aplica                                        | **No se publica** hasta que exista quien lo aplique                                        |
| Embeddings                       | Cohere 1024d / pgvector 768d                                  | Gemini `gemini-embedding-001`, 3072d                             | **El código**                                                                              |
| Nombre del RPC                   | `hybrid_search_wiki_rrf`                                      | `hybrid_search_rrf`                                              | **El código**                                                                              |
| Tareas programadas               | `setInterval`                                                 | `node-cron` que no se arranca                                    | **Cloud Scheduler + `background_jobs`**                                                    |
| Migraciones                      | `008_background_jobs_queue.sql`                               | Dos carpetas; el `008` ya está ocupado                           | **Una sola carpeta**: `database/web-server/migrations/`                                    |
| MCP Game Director                | Idea de backlog                                               | No existe                                                        | **Pieza central**: las herramientas de Orion                                               |
| Proveedor principal              | Gemini 2.0 Flash                                              | Lista con 2.0 y 1.5                                              | **Lista verificada** al implementar                                                        |
| Moneda                           | KilluCoins y, a veces, CrystalCoins                           | KilluCoins                                                       | ⏳                                                                                         |
| Reglas de lore                   | "Nunca reinos, coronas ni tronos"                             | Falta en el periodista; los ejemplos la rompen                   | ⏳ alcance de la regla; después, un solo módulo                                            |

## 6. Hoja de ruta

Nada se publica de forma automática hasta cerrar la fase 0, y Orion no actúa sobre el juego hasta la
fase 5.

### Fase 0 · Cimientos

| Tarea                                                                                                                                  | Hecho cuando                                                                                          |
| :------------------------------------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------- |
| Esquemas Zod de las tres salidas; recompensas y multiplicadores calculados por el servidor; el modificador de mundo deja de publicarse | Un test con salida del LLM inventada (montos absurdos, IDs fuera del RAG) no llega a la base de datos |
| Cloud Scheduler → endpoint interno autenticado → `background_jobs` con `FOR UPDATE SKIP LOCKED` (función RPC)                          | Dos disparos simultáneos producen una sola edición, una sola tanda de misiones y una sola encuesta    |
| Consolidar las migraciones en `database/web-server/migrations/`                                                                        | Una carpeta; orden de aplicación documentado                                                          |
| Lista de proveedores LLM actualizada                                                                                                   | Ningún modelo retirado; test de la cadena de respaldo                                                 |

### Fase 1 · Orion observa

| Tarea                                                                                                                                                    | Hecho cuando                                                                          |
| :------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------ |
| MCP Game Director con las herramientas de solo lectura (`get_server_status`, `analyze_economy_metrics`, `get_active_quests`, `get_recent_events`)        | Orion responde al staff con datos reales del servidor                                 |
| Modo game master de Orion: credencial propia, sin `!exec` ni API de sistema, memoria limitada al lore y al RAG de CrystalTides, sin Hermes _abliterated_ | Un test demuestra que en ese modo no puede leer notas personales ni ejecutar comandos |
| `gm_audit_log`                                                                                                                                           | Cada llamada de Orion queda registrada                                                |

### Fase 2 · Orion aprueba y publica

| Tarea                                                                              | Hecho cuando                                                            |
| :--------------------------------------------------------------------------------- | :---------------------------------------------------------------------- |
| Orion presenta los borradores nocturnos en el canal del staff con aprobar/rechazar | Nada se publica sin aprobación                                          |
| Chats aislados como datos                                                          | Un mensaje de Discord con instrucciones no cambia la salida (test)      |
| Opt-in ⏳ y filtro de reacciones del diseño                                        | Sin opt-in, el nombre y el mensaje de un jugador no salen del bot       |
| Cronista en dos etapas con el catálogo de 29 memes                                 | Los memes cambian según el día (test con dos transcripciones distintas) |

### Fase 3 · Lore canónico ⏳

Una "biblia de lore" corta y aprobada: qué es CrystalTides, la comunidad, los lugares con nombre propio,
el tono, las reglas y el papel de Orion. Alimenta a Orion, a sus facetas y al dataset de los NPCs. Hoy no
existe: el vault tiene el contenido del modpack, pero no historia, facciones ni personajes.

### Fase 4 · RAG

| Tarea                                                                                                      | Hecho cuando                                                                |
| :--------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------- |
| Caché de embeddings por texto normalizado y de resultados con TTL corto, que se vacía al ingerir contenido | Consulta repetida en una instancia caliente < 15 ms; cabecera `X-RAG-Cache` |
| Ingerir el lore canónico                                                                                   | Orion y sus facetas citan el lore sin inventarlo                            |

### Fase 5 · Orion actúa

Acciones de riesgo medio y alto, siempre con aprobación del staff: anuncios, misiones `.toon`, entidades
especiales. Pasan por la política de comandos de CrystalBridge. La gestión de permisos queda excluida.
Incluye la faceta de Administrador.

### Fase 6 · NPCs con persona

Decisiones tomadas: LoRA entrenado en Google Colab (GPUs de 80 GB), servido con llama.cpp en la VM de
Oracle detrás de OmniRoute; el modelo afina la voz y el RAG pone los hechos.

| Tarea                                                                                                      | Hecho cuando                                                 |
| :--------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------- |
| Medir en la VM 2–3 modelos base de 3–8B con un prompt de NPC realista                                      | Hay un modelo elegido con latencia aceptable                 |
| Dataset: fichas de NPC ⏳ + lore canónico; Gemini (vía OmniRoute) genera diálogos y una persona los revisa | Dataset validado, con un conjunto de evaluación aparte       |
| LoRA en Colab, exportado a GGUF                                                                            | El modelo pasa el conjunto de evaluación                     |
| Servicio como proveedor de OmniRoute, expuesto a web-server con autenticación                              | web-server lo usa desde la cadena de LLM                     |
| Integración en el plugin ⏳                                                                                | Un jugador habla con un NPC y la respuesta llega en el juego |

### Más adelante

Director en tiempo real con filtro de Kalman, replays automáticos (KubeJS y ReplayMod), IA de bosses con
intercepción y evaluación del RAG con Ragas.

## 7. Preguntas abiertas ⏳

**Lore:** qué son "Killu" y "las Killus"; la moneda (KilluCoins, CrystalCoins o ambas); el alcance de
"nunca reinos, coronas ni tronos"; si existe una historia del mundo; hasta dónde puede burlarse el
Cronista; qué NPCs habrá; idiomas.

**Orion:** si los jugadores lo ven como game master o cada faceta es un personaje propio (y si Orion
existe dentro del lore); si habla dentro del juego o solo en Discord y la web; si sustituye al bot de
Discord de CrystalTides o conviven; en qué canal y con qué roles se aprueban los borradores; si el
web-server pasa a usar OmniRoute como pasarela única; qué puede proponer en moderación.
