# CrystalTides en la laptop de desarrollo

El panel Pelican y el servidor FRP siguen en OCI. El Wings de la laptop ejecuta el contenedor de Minecraft que ya existía. La maqueta añade dependencias privadas en la red Docker `pelican_nw`. La laptop sirve como entorno de desarrollo para validar la integración que después se trasladará al bare metal.

| Componente    | Configuración de desarrollo                                                                                                                                                                                                  |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Minecraft     | Contenedor de Wings existente, AsyncYouer 1.21.1, CrystalCore 1.5.1                                                                                                                                                          |
| MySQL         | MariaDB existente, alias `ct-dev-db`, esquema nuevo `crystaltides_dev`. El usuario de desarrollo solo tiene permisos sobre ese esquema y solo desde la red de Wings.                                                         |
| Redis         | Instancia `ct-dev-redis` dedicada, autenticada y sin puerto publicado en el host                                                                                                                                             |
| Backend       | `ct-dev-api`, compilado desde el monorepo. Publica `127.0.0.1:13001` en la laptop. Usa la base de desarrollo y consulta el servidor de Minecraft en la red de Wings.                                                         |
| Puente        | MySQL compartido por backend y plugin, sondeo periódico y comandos con HMAC. La lista del piloto admite `say`.                                                                                                               |
| Identidad web | Supabase local con PostgreSQL, Auth, PostgREST y Kong. La API lo consulta por la red `supabase_network_crystal-dev-laptop`. El streaming de IA, Banco, Marketplace y Gacha están desactivados durante la validación inicial. |

## Acceso por SSH

Desde el equipo de desarrollo, el destino `laptop` ya está configurado en SSH. La consola de Wings sigue disponible desde OCI. El túnel local permite abrir el juego en `127.0.0.1:13565` y la API en `http://127.0.0.1:13001/api/system/health`.

```powershell
ssh -NT -o ExitOnForwardFailure=yes -L 127.0.0.1:13565:127.0.0.1:25565 -L 127.0.0.1:13001:127.0.0.1:13001 laptop
```

Se conserva el modo offline del mundo existente para conservar sus identidades. RCON está desactivado. El servicio local `crystaltides-dev-firewall` bloquea el puerto del juego publicado en IPv4 e IPv6 desde redes externas a Wings. El juego y la API se consultan por SSH. Las reglas se cargan tras Docker en la laptop.

## Operación y recuperación

Los valores de desarrollo se generan en la laptop y se guardan con permisos restrictivos en `~/crystaltides-dev`. La carpeta `backups` contiene los dos archivos de configuración anteriores al piloto. Guardar cualquier trabajo posterior antes de restaurarlos. El JAR se instala en el directorio de plugins del volumen de Wings y los dos archivos restaurables son `server.properties` y `plugins/CrystalCore/config.yml`.

El backend firma los mensajes de la cola con `WEBBRIDGE_COMMAND_SECRET`. CrystalCore verifica la firma y una lista explícita de comandos. Para migrar ambos procesos, configurar el mismo secreto antes de habilitar el consumo. Las filas antiguas sin firma se descartan si la firma es obligatoria. Las firmas verifican integridad y procedencia. La cola reclama antes de ejecutar; un corte entre ambos pasos puede dejar un comando sin ejecutar. La entrega de premios exige resolver ese caso antes de activarse.

Usar cuentas de prueba del Supabase local para las rutas autenticadas. Antes de habilitar WebSocket, configurar un endpoint privado con TLS y el token correspondiente. La activación del mercado sigue el [spec de economía](../architecture/specs/02-market-economy.md).

## Resultado de la validación

En la última prueba operativa, la API leyó el estado de Youer 1.21.1 y CrystalCore inicializó Redis y la base de desarrollo. El backend encoló un comando firmado en MariaDB y la consola de Minecraft mostró el mensaje de prueba. OCI alcanzó el Wings mediante FRP. La migración de vinculación añadió `avatar_url` al esquema de desarrollo.

El JAR con los cambios posteriores de vinculación quedó en `~/crystaltides-dev/CrystalCore-1.5.1-next.jar` para el siguiente arranque. Pasaron 33 pruebas Java y 17 pruebas dirigidas del backend. La descarga de la imagen PostgreSQL de Supabase sufrió límites del registro y la integración local quedó sin verificar.

## Validación de vinculación del 15 de diciembre de 2026

Se instaló el JAR preparado en el volumen del Wings existente. Tras arrancar Supabase, el backend conservó su configuración de desarrollo y devolvió estado `ready` con MariaDB y Supabase disponibles. Se desplegó una corrección que acepta los seis caracteres alfanuméricos generados por CrystalCore, manteniendo los códigos numéricos. Pasaron siete pruebas de validación.

Se aplicó en Supabase local la [migración de protección del perfil](../../database/web-server/migrations/20261017_protect_profile_economy_columns.sql). El disparador anterior hacía referencia a una columna ausente y bloqueaba la creación de usuarios. Con la versión del repositorio se verificaron el inicio de sesión, la creación de un código web en MariaDB, el consumo único de un código de Minecraft simulado y la sincronización del UUID y del nombre en Supabase Auth. Al terminar se retiraron la cuenta temporal, el perfil y los registros de vinculación de la prueba.

El Wings modded inició CrystalCore, pero el intento con un jugador perdió la conexión al caerse Youer. El informe `crash-2026-12-15_05.18.25-server.txt` registra un conflicto del mixin de Blueprint 8.1.1 en `StructureStart.placeInChunk`. Hace falta resolver ese conflicto para completar la prueba dentro del mundo modded.

Para verificar el flujo del plugin, se usó un Paper 1.21.1 temporal y privado en la laptop con el mismo JAR de CrystalCore, la misma API y la misma MariaDB. Un jugador de prueba consumió con `/link` un código emitido por la web. En el otro sentido, generó un código en Minecraft que la API consumió una sola vez y sincronizó en Supabase Auth. Se retiraron los datos temporales de la vinculación al terminar.

## Pilotos de operación

El contenedor de desarrollo `ct-dev-api` sirve el reporte de staff desde `127.0.0.1:13001`. La imagen anterior está disponible en `ct-dev-api-before-specs`. La migración de `market_trades` está aplicada en `crystaltides_dev` y el JAR de los tres specs está en `~/crystaltides-dev/CrystalCore-1.5.1-specs.jar`. La bolsa quedó habilitada en una instancia Paper privada para probar el flujo con MariaDB. El intercambio en Wings permanece desactivado.

El piloto de captura conservó el `.mcpr` de Ignis en `~/crystaltides-dev/ct-spec-replay-neoforge/recordings/chunks/ignis-pilot`. La prueba usó un mundo de NeoForge independiente y dejó el mundo de Wings fuera de la captura. El [spec de replays](../architecture/specs/03-boss-replays.md) registra la incompatibilidad reproducida en AsyncYouer.
