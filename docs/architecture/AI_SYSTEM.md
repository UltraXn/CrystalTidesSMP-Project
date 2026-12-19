# Sistema de IA de CrystalTides

Borrador de arquitectura para revisión. Evaluado el 14 de diciembre de 2026 sobre el árbol local del monorepo (`1279fcf`) y CrystalCore (`12ac4b0` más cambios locales). Los estados de esta revisión se refieren a rutas de código presentes. La disponibilidad en producción requiere corroborar las versiones desplegadas y sus datos.

Documento de origen en el vault de Abyssal Throughts, `40 - Projects/CrystalTidesSMP/Management/Plan de Arquitectura - IA Crystal Intelligence Loop.md`. El diseño de ajustes por volumen está en `Technical/Architecture/Sistema IA de Ajuste Bursatil por Volumen y Generador de Misiones Diarias.md` del mismo proyecto.

## Objetivo y límites

Orion ayuda al staff a entender el servidor, prepara contenido a partir de hechos verificables y presenta borradores para aprobación. CrystalCore captura eventos del juego. El backend agrega datos, valida operaciones y aplica las reglas que afectan saldos, recompensas y publicaciones. El modo de juego de Orion tendrá una identidad propia, herramientas de alcance limitado, auditoría y acceso solo al contexto de CrystalTides. Orion es el asistente del staff. El futuro MCP Game Director es la interfaz que le permitirá consultar indicadores mediante herramientas acotadas. RAG es la búsqueda sobre el lore, el inventario del modpack y los eventos que puedan respaldar una respuesta.

El primer alcance cubre un reporte privado de operación, la observación de una parte del mercado y un piloto de replay de un boss. Las misiones económicas, los precios programados y el contenido público se habilitan en fases posteriores. El plan mantiene la separación de memoria, el uso de RAG y manifiestos para hechos del juego, y las plantillas de respaldo para contenido. NPCs, control de ritmo en vivo y lectura de chat para la prensa quedan en fases posteriores.

## Inventario del código actual

| Área                   | Presente en el árbol                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Brecha con el plan                                                                                                                                                                                                                                                                                    |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Mercado                | CrystalCore registra `MarketplaceModule`. Ajusta precios al comprar o vender, aplica límites por ítem y vuelca precios y contadores acumulados a MySQL (`market_prices`) cada cinco minutos. `/bolsa` llama al módulo y los intercambios modifican el inventario y el saldo en memoria de `CrystalProfile`. [Mercado][market] · [Comando][bolsa]                                                                                                                                                                     | El módulo inicia el catálogo en memoria con valores base. La escritura periódica no reconstruye por sí sola el mercado tras un reinicio. No se localizó un registro de operaciones confirmadas que permita reconstruir las últimas 24 h ni el motor periódico descrito en el vault.                   |
| Saldos y misiones      | Para cuentas vinculadas, `ProfileModule` carga y guarda `linked_accounts.gacha_balance` y el backend Gacha modifica esa columna por delta. Banco puede cargar además un saldo SQLite al perfil si está habilitado. El reclamo de racha y `/misiones` ya existen como flujos separados. El Dungeon Master genera y persiste misiones; `questService` usa el `reward_kc` devuelto por el modelo. [Perfil][profile] · [Banco][banco] · [Saldo][balance] · [Racha][roadmap] · [Misiones][quests] · [/misiones][misiones] | Un guardado tardío del perfil puede sobrescribir un débito o crédito web. Queda por fijar qué fuente autoriza cada movimiento y qué copia es de lectura. Falta un contrato de misión con recompensas del servidor, progreso comprobable y reclamo idempotente específico de misiones IA.              |
| Telemetría de bosses   | `BossTelemetryModule` conserva sesiones por entidad, agrega daño de jugadores, avisa al cruzar el 20 % de vida y descarta sesiones inactivas después de 90 s en el siguiente barrido. `AIEventStreamModule` envía muertes de bosses con jugador acreditado a Supabase por separado, junto con otros eventos del juego. [Telemetría][boss] · [Eventos][events]                                                                                                                                                        | El aviso no inicia captura. El resumen de sesión, el aviso y la muerte carecen de un identificador de encuentro compartido. No se localizó un capturador, exportación `.mcpr`, almacenamiento, renderizado ni flujo editorial de clips.                                                               |
| Reportes al staff      | Backend de tickets con recuentos de abiertos y urgentes, salud/readiness del backend y consulta de disponibilidad y jugadores de Minecraft. CrystalCore tiene un exportador opcional de TPS y MSPT y el repositorio incluye la configuración de recolección en Prometheus. Hay una ruta separada de reportes de crasheo. [Tickets][tickets] · [Salud][health] · [Minecraft][status] · [Métricas][metrics] · [Prometheus][prom] · [Proxy][proxy] · [Crasheos][crashes]                                                | Falta un parte privado consolidado y confirmar la disponibilidad del exportador en el entorno objetivo. Faltan un contrato de reporte, antigüedad por fuente y un flujo de entrega o revisión del staff.                                                                                              |
| Contenido público      | API pública de misiones/periódico y disparos manuales con rol admin para periódico, misiones y encuesta. El Cronista toma chat y eventos, genera una edición y la persiste. El Oráculo genera y anuncia encuestas. El GET público de misiones también intenta generar y escribir si la consulta queda vacía o falla. [Rutas IA][ai] · [Controlador][ai-controller] · [Cronista][news] · [Oráculo][poll]                                                                                                              | Generación y publicación aún se acoplan en estos servicios. Faltan estados de borrador y aprobación. El chat con nombres queda fuera del primer parte operativo.                                                                                                                                      |
| Automatización y Orion | Hay servicios de generación, RAG y funciones de cron en memoria. [Cron][cron] · [RAG][rag]                                                                                                                                                                                                                                                                                                                                                                                                                           | La búsqueda local encontró la declaración de `startAICronJobs` sin invocación, y ninguna implementación del MCP Game Director ni de la cola `background_jobs` en el ámbito revisado. La lectura pública de misiones y los disparos manuales son los puntos de entrada que se identificaron en código. |

## Decisiones de diseño

- El backend ofrece un reporte interno estructurado y autenticado para staff. Incluye ventana UTC, hora de la observación, definición de cada indicador y estado por fuente (vigente, atrasada o no disponible). El resumen determinista funciona por sí solo. Orion podrá explicar esos datos cuando tenga una identidad de lectura acotada.
- El piloto cobra precios fijos de 2 KC por trigo y 15 KC por hierro. Calcula una cotización por volumen para el reporte. Las compras, las ventas y la gacha web comparten el saldo de la cuenta vinculada en MariaDB.
- El evento de combate describe el encuentro y queda disponible aunque falle la captura. El piloto usa un único boss y un adaptador de captura compatible con el entorno real. El umbral del 20 % marca el momento a conservar. La captura necesita estar armada antes de ese momento y mantener un búfer temporal acotado: iniciar la grabación tras el evento pierde un golpe letal. Un piloto debe cubrir tanto el cruce con vida restante como un golpe letal desde encima del umbral.
- Los clips se mantienen privados para revisión. La publicación posterior requiere aprobación explícita y una política verificable de participantes, cámaras, retención y borrado.
- Periódico, reporte operativo y reportes de crasheo tienen audiencias distintas. El reporte operativo usa agregados de tickets, estado del servidor, encuentros y mercado. El periódico conserva su flujo editorial hasta migrarlo. Los disparos admin actuales publican directamente y deben pasar a producir borradores antes de que Orion pueda usar ese flujo. Orion queda fuera de sanciones, cambios de rol y consola general.

## Plan de implementación

Los tres specs documentan el contrato implementado y las pruebas del piloto. El inventario anterior describe el punto de partida. [01. Reporte operativo](specs/01-staff-operations-report.md) · [02. Economía](specs/02-market-economy.md) · [03. Replays de bosses](specs/03-boss-replays.md)

### 1. Reporte de operaciones bajo demanda

1. En `aiRoutes.ts`, incorporar `GET /api/ai/ops-report` con `authenticateToken` y `checkRole(STAFF_ROLES)`, igual que las rutas de staff de tickets. Usar JSON en la primera entrega. La consulta cubre las últimas 24 horas UTC en el intervalo `[inicio, fin)`. Tickets y jugadores son observaciones del momento.
2. Reusar `getTicketStats` y extraer la consulta de Minecraft del manejador público, conservando su respuesta actual mientras el parte distingue un tiempo de espera agotado de cero jugadores. Contar solo eventos `boss_fight_kill` recibidos en la ventana. Actualmente se omiten muertes sin jugador acreditado y un envío fallido puede perderse. Si la consulta de bosses devuelve cero, significa cero registros recibidos y la cobertura sigue siendo desconocida. El exportador ya mide TPS (ticks por segundo) y MSPT (milisegundos por tick). El proxy actual solo admite ingesta y deja fuera la API de lectura de Prometheus. Integrar esas series después de verificar la recolección y definir acceso privado desde el backend. Para esa fase, usar 60 segundos como umbral inicial de dato atrasado.
3. Devolver `window`, `generatedAt` y resultados por fuente con `status`, `observedAt`, `coverage` y sus valores. Validar el contrato en tiempo de ejecución. Evitar nombres de jugadores, chat y texto de tickets. Probar roles, límites UTC y caídas de fuentes. El endpoint bajo demanda realiza solo lecturas.
4. La entrega programada es la segunda versión. Reusar la clave tipo + inicio de ventana UTC para que un reintento encuentre el mismo reporte. Persistir el resultado antes de anunciarlo y registrar el estado del envío. Incorporar Orion/MCP de lectura después de definir credenciales, autorización por herramienta y auditoría.

**Aceptación.** Un usuario fuera del staff no lee el reporte. Una caída de fuente aparece como dato faltante, mientras una respuesta válida con cero aparece como cero. En la segunda versión, una ejecución repetida para la misma ventana conserva un único reporte. El parte operativo funciona con el proveedor LLM deshabilitado.

### Contrato de la primera entrega

El reporte reutiliza el conector de Supabase, `getTicketStats`, el ping Java, los middlewares de autenticación y roles, y `sendSuccess`. El cliente HTTP recibe `Cache-Control: private, no-store`.

| Fuente        | Valor si responde                                                                                   | Cobertura inicial  |
| ------------- | --------------------------------------------------------------------------------------------------- | ------------------ |
| `tickets`     | `{ open: number, urgent: number }` a partir de `getTicketStats`                                     | `current_snapshot` |
| `minecraft`   | `{ players, capacity, latencyMs }` a partir del ping Java                                           | `current_snapshot` |
| `bosses`      | `{ killsReceived }` con un conteo exacto de eventos `boss_fight_kill` recibidos en el intervalo UTC | `received_only`    |
| `performance` | `null` con estado `not_configured` hasta integrar Prometheus                                        | `null`             |
| `market`      | Agregados por recurso y sentido, con la cotización calculada por volumen                            | `confirmed_only`   |

Los resultados van bajo `data.sources` en la respuesta estándar del backend. Cada uno lleva `status`, `coverage`, `observedAt` y `value`. La ausencia de muertes recibidas con una consulta exitosa devuelve `killsReceived: 0`. El endpoint mantiene HTTP 200 cuando una fuente falla, y los middlewares devuelven 401 o 403 para solicitudes sin autorización. El cron, Prometheus y la publicación quedan en fases posteriores.

**Pruebas previstas.** Ejecutar en `apps/web-server` `bun run test opsReport serverStatusRoutes`. Cubrir rol de staff, 401/403, una fuente fallida, cero válido, ningún dato personal en la respuesta y compatibilidad con la ruta pública de estado.

### 2. Economía medible en paralelo

1. Usar `linked_accounts.gacha_balance` como saldo de las cuentas vinculadas y reservar Banco para los perfiles locales. El perfil guarda las estadísticas de juego y conserva una copia de lectura del saldo.
2. Aplicar deltas del mercado en MariaDB con un ID por operación. Registrar la reserva antes del cambio en el inventario y conservar los casos ambiguos como pendientes hasta conciliarlos.
3. Empezar con trigo y hierro. Registrar ID único, hora UTC, ítem, compra o venta, cantidad, cotización aplicada, delta efectivo KC y estado. Calcular el precio unitario realizado como valor absoluto del delta efectivo dividido por la cantidad. Comparar precios simulados con las cotizaciones actuales usando agregados de operaciones confirmadas en 24 h. Cambiar precios activos tras aprobar la política y reconciliar las operaciones pendientes.
4. Antes de activar misiones económicas, separar el GET público de la generación y conservar un estado de respuesta cuando no haya misiones vigentes. Validar objetivos contra el catálogo, fijar las recompensas en el servidor y exigir una clave única por jugador y misión al reclamar.

**Aceptación.** El reporte explica el volumen y precio realizado a partir de operaciones confirmadas. Un reintento no duplica movimientos. Un fallo a mitad deja una operación recuperable y visible. Reiniciar no borra el historial ni mezcla las métricas de mercado con saldo Gacha. La simulación devuelve precios propuestos dentro de sus límites y deja intactos los precios efectivos.

### Prueba inicial de economía en un entorno de prueba

La prueba del piloto cubrió compra, venta, saldo insuficiente y un crédito web posterior al intercambio. La prueba con la integración de Banco habilitada y los casos de corte durante el guardado requieren validación antes de habilitar el mercado para jugadores. [Verificación del piloto económico](specs/02-market-economy.md)

### 3. Un encuentro de boss de extremo a extremo

1. Crear un ID de encuentro al primer daño de un jugador y mantenerlo mientras viva esa sesión de `BossTelemetryModule`. Cerrar por muerte o inactividad. Un nuevo combate contra la misma entidad tras expirar recibe un ID nuevo. Adjuntar el ID al registro de clímax y compartirlo con el productor de la muerte. Mantener el formato `boss_fight_kill` para Cronista y Oráculo mientras se incorporan los nuevos eventos.
2. Hacer primero una prueba de compatibilidad en un servidor con la misma combinación de Minecraft, mods y bridge. Probar un boss y una cámara con un búfer temporal y una exportación de hasta 45 segundos. Armar al comenzar la sesión para conservar vídeo anterior al umbral o al golpe letal. Medir almacenamiento, carga de captura y TPS/MSPT con y sin grabación antes de elegir el capturador y fijar el presupuesto de recursos.
3. Tras la prueba, hacer que un solo productor cierre cada encuentro y correlacione la derrota con la sesión. Evitar que dos listeners con la misma prioridad dependan de cuál se ejecuta antes. Guardar un único artefacto privado por encuentro y limpiar los temporales. Mantener ubicaciones y metadatos de captura fuera de la ingesta que lee el Cronista. Antes de informar un total de encuentros, registrar y deduplicar intentos de entrega y comparar los cierres de origen con los recibidos. Si falla la captura, conservar el resumen textual y el motivo de cierre. Publicar material solo después de aprobar la política editorial y de privacidad.

**Aceptación.** Dos bosses del mismo tipo tienen IDs distintos; reintentar el evento de clímax deja como máximo un clip por encuentro. Muerte, expiración y error de captura dejan estados distinguibles. La captura se verifica reproduciendo el archivo en el entorno objetivo. El staff puede revisar y eliminar el clip, y un tercero carece de acceso.

### Prueba inicial de compatibilidad de replay

En una copia de prueba con la misma versión de Minecraft, el mismo cargador y los mismos mods, usar `cataclysm:ignis` y un punto fijo de cámara. Probar primero si un recorder compatible con la pila puede producir un archivo reproducible con actores y entidades de mods visibles. Repetir un combate con cruce no letal del 20 % y otro que pase de más del 20 % a cero de un golpe. En ambos, revisar que el archivo contenga el instante del evento y al menos los segundos inmediatamente anteriores disponibles dentro del búfer. Tomar una referencia sin grabar y medir TPS, MSPT y tamaño del archivo con grabación. Registrar versión del recorder, duración y formato reproducible. Si no se conserva el evento o no se reproduce la entidad, la primera entrega se queda en telemetría y el reporte de combates. La integración de captura, permisos del archivo, presupuesto de recursos y retención necesita una decisión basada en esa prueba.

## Fases posteriores

Conservar el orden general del plan original para automatizar contenido público. Primero validar las salidas y mover recompensas y multiplicadores a reglas del servidor. Después aislar contexto y credenciales de Orion, verificar aprobación del staff y consentimiento para prensa, y consolidar lore. Quedan como líneas posteriores el Cronista en dos etapas, el mantenimiento de proveedores, caché y evaluación de RAG, las acciones aprobadas vía CrystalBridge y los NPC con persona. Cada línea necesita un alcance revisado antes de implementarse.

## Preguntas para decisión

- ¿Quién puede aprobar una modificación de precios fuera del piloto?
- ¿Qué grabador se usará en el entorno modificado y qué política de consentimiento y retención tendrá la captura audiovisual?
- ¿Qué staff recibe cada reporte y dónde aprueba material editorial?

[market]: ../../plugins/crystalcore/src/main/java/com/crystaltides/core/modules/MarketplaceModule.java
[balance]: ../../apps/web-server/services/gachaBalanceService.ts
[roadmap]: ../../apps/web-server/controllers/roadmapController.ts
[quests]: ../../apps/web-server/services/questService.ts
[boss]: ../../plugins/crystalcore/src/main/java/com/crystaltides/core/modules/BossTelemetryModule.java
[events]: ../../plugins/crystalcore/src/main/java/com/crystaltides/core/modules/AIEventStreamModule.java
[tickets]: ../../apps/web-server/services/ticketService.ts
[health]: ../../apps/web-server/routes/systemRoutes.ts
[status]: ../../apps/web-server/routes/serverStatusRoutes.ts
[crashes]: ../../apps/web-server/controllers/crashReportController.ts
[ai]: ../../apps/web-server/routes/aiRoutes.ts
[news]: ../../apps/web-server/services/newspaperService.ts
[poll]: ../../apps/web-server/services/aiPollService.ts
[cron]: ../../apps/web-server/services/aiCronService.ts
[rag]: ../../apps/web-server/services/ragService.ts
[bolsa]: ../../plugins/crystalcore/src/main/java/com/crystaltides/core/commands/BolsaCommand.java
[profile]: ../../plugins/crystalcore/src/main/java/com/crystaltides/core/modules/ProfileModule.java
[banco]: ../../plugins/crystalcore/src/main/java/com/crystaltides/core/modules/BancoModule.java
[misiones]: ../../plugins/crystalcore/src/main/java/com/crystaltides/core/commands/MisionesCommand.java
[metrics]: ../../plugins/crystalcore/src/main/java/com/crystaltides/core/modules/MetricsModule.java
[prom]: ../../deploy/oracle-cloud/observability/prometheus.yml
[ai-controller]: ../../apps/web-server/controllers/aiController.ts
[proxy]: ../../deploy/oracle-cloud/Caddyfile
