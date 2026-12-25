# CrystalTides en la laptop de desarrollo

El panel Pelican y el servidor FRP siguen en OCI. El Wings de la laptop ejecuta el contenedor de Minecraft que ya existía. La maqueta añade dependencias privadas en la red Docker `pelican_nw`. La laptop sirve como entorno de desarrollo para validar la integración que después se trasladará al bare metal.

| Componente | Configuración de desarrollo |
|---|---|
| Minecraft | Contenedor de Wings existente, AsyncYouer 1.21.1, CrystalCore 1.5.1 |
| MySQL | MariaDB existente, alias `ct-dev-db`, esquema nuevo `crystaltides_dev`. El usuario de desarrollo solo tiene permisos sobre ese esquema y solo desde la red de Wings. |
| Redis | Instancia `ct-dev-redis` dedicada, autenticada y sin puerto publicado en el host |
| Backend | `ct-dev-api`, compilado desde el monorepo. Publica `127.0.0.1:13001` en la laptop. Usa la base de desarrollo y consulta el servidor de Minecraft en la red de Wings. |
| Puente | MySQL compartido por backend y plugin, sondeo periódico y comandos con HMAC. La lista del piloto admite `say`. |
| Identidad web y contenido | El backend de la maqueta aún necesita una instancia Supabase de desarrollo. El streaming de IA, Banco, Marketplace y Gacha están desactivados durante la validación inicial. |

## Acceso por SSH

Desde el equipo de desarrollo, el destino `laptop` ya está configurado en SSH. La consola de Wings sigue disponible desde OCI. El túnel local permite abrir el juego en `127.0.0.1:13565` y la API en `http://127.0.0.1:13001/api/system/health`.

```powershell
ssh -NT -o ExitOnForwardFailure=yes -L 127.0.0.1:13565:127.0.0.1:25565 -L 127.0.0.1:13001:127.0.0.1:13001 laptop
```

Se conserva el modo offline del mundo existente para conservar sus identidades. RCON está desactivado. El servicio local `crystaltides-dev-firewall` bloquea el puerto del juego publicado en IPv4 e IPv6 desde redes externas a Wings. El juego y la API se consultan por SSH. Las reglas se cargan tras Docker en la laptop.

## Operación y recuperación

Los valores de desarrollo se generan en la laptop y se guardan con permisos restrictivos en `~/crystaltides-dev`. La carpeta `backups` contiene los dos archivos de configuración anteriores al piloto. Guardar cualquier trabajo posterior antes de restaurarlos. El JAR se instala en el directorio de plugins del volumen de Wings y los dos archivos restaurables son `server.properties` y `plugins/CrystalCore/config.yml`.

El backend firma los mensajes de la cola con `WEBBRIDGE_COMMAND_SECRET`. CrystalCore verifica la firma y una lista explícita de comandos. Para migrar ambos procesos, configurar el mismo secreto antes de habilitar el consumo. Las filas antiguas sin firma se descartan si la firma es obligatoria. Las firmas verifican integridad y procedencia. La cola reclama antes de ejecutar; un corte entre ambos pasos puede dejar un comando sin ejecutar. La entrega de premios exige resolver ese caso antes de activarse.

El navegador y las rutas que requieren sesiones de usuario necesitan una instancia y cuentas de Supabase de desarrollo. Antes de habilitar WebSocket, configurar un endpoint privado con TLS y el token correspondiente. Para habilitar el mercado, resolver primero la autoridad de saldo entre perfil, Banco y Gacha conforme al [plan de IA y operaciones](../architecture/AI_SYSTEM.md).
