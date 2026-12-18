# Migración del web de GCP (Cloud Run) a OCI

Estado: **preparado en el repo, sin aplicar**. Nada de esto toca infraestructura real
hasta que se sigan, a mano, los pasos de la [lista de cutover](#lista-de-cutover).

Alcance: la API `apps/web-server` y la SPA `apps/web-client`. Supabase no se mueve. El
servidor de juego (Paper + CrystalCore) y su MySQL tampoco.

## 1. Inventario de dependencias de GCP (al 2026-12-18)

| Pieza                                                                              | Hoy                                                                                                                                                             | Qué pasa con ella                                                                                                                                                                                                           |
| :--------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Cloud Run `crystaltides-backend`                                                   | API, 1 CPU / 768 MiB, máx. 3 instancias, escala a 0, puerto 3001                                                                                                | Se reemplaza por el contenedor `crystaltides-api` en la VM de OCI.                                                                                                                                                          |
| Cloud Run `crystaltides-web`                                                       | SPA en nginx-unprivileged, 128 MiB, puerto 8080                                                                                                                 | Se reemplaza por `crystaltides-web` en la VM. La misma imagen y el mismo `deploy/nginx/nginx.conf`.                                                                                                                         |
| Domain mappings de Cloud Run                                                       | `crystaltidessmp.net` (3 A + 4 AAAA a 216.239.x.21 / 2001:4860:…) y `api` (CNAME `ghs.googlehosted.com`), todos con proxy de Cloudflare; `www` es CNAME al apex | El cutover cambia solo estos registros en Cloudflare.                                                                                                                                                                       |
| Artifact Registry `us-central1-docker.pkg.dev/crystaltides-prod/crystaltides-repo` | Imágenes `backend` y `frontend`, limpieza automática, tag `prod-serving`                                                                                        | Se reemplaza por GHCR (`ghcr.io/ultraxn/crystaltides-{api,web}`), con el `GITHUB_TOKEN` del job.                                                                                                                            |
| `.github/workflows/deploy.yml`                                                     | Build + push a Artifact Registry + deploy a Cloud Run en cada push a `main`                                                                                     | Sigue igual durante la migración. Se retira al apagar Cloud Run (lo cubre `deploy-workflow.test.ts`, que se borra con él).                                                                                                  |
| Auth de GitHub Actions                                                             | WIF (`GCP_WORKLOAD_IDENTITY_*`) con respaldo `GCP_CREDENTIALS` (clave JSON)                                                                                     | Sin equivalente en OCI: el deploy entra por SSH con una clave atada a `deploy.sh`. Retirar WIF, la clave JSON y la cuenta `github-deployer` al apagar Cloud Run.                                                            |
| Secret Manager `vault-token`                                                       | Único secreto de Cloud Run: el token de Vault                                                                                                                   | En OCI vive en `api.secrets.env` (0600) en la VM.                                                                                                                                                                           |
| Vault `secret/data/crystaltides`                                                   | En la **VM de OCI** (`crystaltides-vault`), expuesto como `vault.crystaltidessmp.net` (DNS sin proxy). Cloud Run lo lee por internet                            | La API lo lee por la red Docker interna (`http://crystaltides-vault:8200`). Ver el [riesgo de Vault](#riesgos-encontrados).                                                                                                 |
| GitHub secret `ENV_FILE`                                                           | Configuración no secreta de Cloud Run                                                                                                                           | Pasa a `api.env` en la VM (plantilla: `deploy/oracle-cloud/web/api.env.example`).                                                                                                                                           |
| Terraform `deploy/gcp/terraform`                                                   | Cloud Run, Artifact Registry, `github-deployer`, APIs, presupuesto, export de facturación                                                                       | **No se aplica nada.** Al apagar Cloud Run, quitar esos recursos con un `terraform plan` revisado. El presupuesto y el export se quedan mientras exista el proyecto.                                                        |
| Scheduler / cron                                                                   | No hay Cloud Scheduler. Los crons son `node-cron` dentro de la API (`cleanupService`: semanal y diario a la 01:00; `aiCronService` no se invoca nunca)          | En la VM la API está siempre encendida: los crons **pasan a correr de verdad** (en Cloud Run con escala a 0 podían no dispararse). Debe haber una sola réplica.                                                             |
| Google APIs usadas por la API                                                      | Gemini (`GEMINI_API_KEY`), Calendar (cuenta de servicio `GOOGLE_SERVICE_ACCOUNT_EMAIL`/`GOOGLE_PRIVATE_KEY`)                                                    | No dependen de dónde corre la API, pero **si la clave o la cuenta de servicio son del proyecto `crystaltides-prod`, ese proyecto no se puede borrar**. Ver [Retiro de GCP](#6-retiro-de-gcp-más-adelante-con-confirmación). |
| nginx `deploy/nginx/nginx.conf`                                                    | Config del contenedor de la SPA (CSP, HSTS, anti-fuzzing)                                                                                                       | Igual. No depende de GCP.                                                                                                                                                                                                   |
| Cloudflare                                                                         | Proxy delante de todo, SSL **Full (strict)**, `always_use_https` apagado                                                                                        | Igual; el origen pasa a ser Caddy en la VM con un certificado Origin CA.                                                                                                                                                    |

## 2. Diseño objetivo

```
Cliente ─▶ Cloudflare (proxy, WAF, Full strict)
             └─▶ VM OCI 150.136.151.234 :443  Caddy  (cert Origin CA; solo IPs de Cloudflare)
                    ├─ crystaltidessmp.net, www ─▶ crystaltides-web:8080  (nginx, SPA)
                    └─ api.crystaltidessmp.net  ─▶ crystaltides-api:3001  (Express + /ws)
                                                     ├─▶ Vault  crystaltides-vault:8200 (red Docker)
                                                     ├─▶ Supabase (internet)
                                                     └─▶ MySQL del juego (internet, cola firmada)
```

- **Compose propio** (`deploy/oracle-cloud/web/compose.yml`, proyecto `crystaltides-web`):
  se despliega y revierte sin tocar Pelican, Vault ni el bot. Se une a la red externa
  `pelican-network`, donde ya están Caddy y Vault. No publica puertos.
- **Normas de contenedores**: imágenes multi-stage con usuario sin privilegios (ya lo
  eran), `restart`, `mem_limit`/`cpus`/`pids_limit`, logs `json-file` 10m×3,
  `stop_grace_period: 30s`, healthchecks, y además `read_only`, `cap_drop: ALL` y
  `no-new-privileges`. Excepción justificada: la API es distroless (sin curl), así que
  su healthcheck usa el `fetch` de Node; la SPA usa `wget` de BusyBox.
- **Arquitectura**: la VM es Ampere A1 (arm64). Todas las imágenes base fijadas por
  digest son índices multi-arch con `linux/arm64` (comprobado). El workflow compila en
  `ubuntu-24.04-arm` (nativo, gratis en repos públicos), sin QEMU.
- **TLS**: Cloudflare exige un certificado válido en el origen (Full strict). Un
  certificado **Origin CA** de Cloudflare para `crystaltidessmp.net` y
  `*.crystaltidessmp.net` hace que el origen sea válido antes de mover el DNS. Con
  Let's Encrypt habría unos minutos de error 525 tras el cambio, porque no puede validar
  mientras el DNS apunta a Google.
- **Solo Cloudflare**: Caddy corta (`abort`) toda conexión que no venga de los rangos de
  Cloudflare o de la propia VM. Así no se salta el WAF yendo a la IP y no se falsifica
  `CF-Connecting-IP`. `TRUST_PROXY_HOPS=1` sigue valiendo (Caddy es el único salto).
- **CI/CD** (`.github/workflows/deploy-oci.yml`):
  - Push a `main` (o dispatch en `main`) → tests → build arm64 → push a GHCR con el SHA → SSH a la VM → `deploy.sh deploy <api|web> <sha>`.
  - Corre **en paralelo** con `deploy.yml` mientras dure la migración: Cloud Run y OCI quedan con la misma versión, y el cutover o el rollback son solo DNS.
  - Inerte hasta que exista la variable de repo `OCI_DEPLOY_ENABLED=true`.
  - El job usa el environment `oci-production`, que admite revisores obligatorios.
- **Deploy en la VM** (`deploy/oracle-cloud/web/deploy.sh`):
  - La clave SSH de CI está atada a este script (`command=…,restrict` en `authorized_keys`): aunque se filtre, no da shell ni túneles.
  - El token de GHCR llega por stdin, vive en un `DOCKER_CONFIG` temporal y caduca con el job.
  - La versión candidata solo se escribe en `.env` cuando el contenedor queda healthy (`/api/system/ready`, que da 503 mientras Vault no entrega los secretos). Si no lo logra en 180 s, vuelve sola a la anterior.
  - `rollback` vuelve a la versión anterior a mano y es idempotente: repetirlo no deshace nada.
  - Un `flock` serializa deploy y rollback. Se conservan solo la imagen actual y la anterior.
- **Secretos**: nada secreto pasa por GitHub salvo la clave SSH de deploy. La API lee:
  - `api.env`: configuración no secreta.
  - `api.secrets.env` (0600, dueño `deploy`): el `VAULT_TOKEN` (modo A) o los secretos directamente (modo B).

## 3. Decisiones a confirmar

| #   | Decisión                   | Recomendación                                                                                                                                   | Alternativa                                                                      |
| :-- | :------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------- |
| D1  | Registro de imágenes       | **GHCR** (gratis, sin credenciales permanentes en la VM)                                                                                        | OCIR (otro token que gestionar)                                                  |
| D2  | Mecanismo de deploy        | **SSH + forced command** a `deploy.sh`                                                                                                          | Pull en la VM (Watchtower): más piezas y sin feedback en CI                      |
| D3  | Dónde se sirve la SPA      | **Mismo contenedor nginx detrás de Caddy** (cero cambios en la imagen)                                                                          | Cloudflare Pages: no usa la VM, pero cambia el pipeline del frontend             |
| D4  | TLS del origen             | **Certificado Origin CA de Cloudflare** (sin ventana de 525)                                                                                    | Let's Encrypt automático de Caddy, con minutos de 525 en el cutover              |
| D5  | Secretos de la API         | **Modo B para el cutover** (`api.secrets.env`, sin Vault) mientras Vault siga en modo dev; modo A cuando Vault tenga almacenamiento persistente | Modo A desde el día 1: la API depende de un Vault que pierde todo al reiniciarse |
| D6  | `WEBBRIDGE_COMMAND_SECRET` | **Cambio aparte, después del cutover**: no cambiar dos cosas a la vez                                                                           | Activarlo en el mismo cutover                                                    |
| D7  | Cuándo se apaga Cloud Run  | **Tras 7–14 días estable en OCI**, con confirmación explícita                                                                                   | Apagarlo en el cutover (rollback más lento)                                      |

## Riesgos encontrados

- **Vault en modo dev.** `deploy/oracle-cloud/compose.yml` arranca Vault con `server -dev`:
  - Guarda todo en memoria. Si el contenedor se reinicia, pierde todos los secretos, y la API, en Cloud Run o en OCI, se queda reintentando cada 10 s sin arrancar.
  - Si `VAULT_DEV_ROOT_TOKEN_ID` no está en el `.env` de la VM, el token root es el valor por defecto que está en este repo público.
  - Además, `vault.crystaltidessmp.net` está en DNS sin proxy, abierto a internet.
  - Hay que comprobar en la VM cómo corre de verdad. Esto existe hoy, con o sin migración.
- **Cola del puente sin firmar.** `WEBBRIDGE_COMMAND_SECRET` no está configurado, así que la API encola los comandos sin firma.
  - Un CrystalCore que valide la firma (1.5.1-next en adelante) rechaza esas filas.
  - Uno antiguo ejecutaría `hmac:comando` como comando literal si se activa la firma antes de actualizar el plugin.
  - El secreto se activa en la API y en el plugin a la vez, en una ventana propia.
- **MySQL del juego.** El usuario de `MC_DB_*` debe aceptar conexiones desde la IP de salida de la VM (`150.136.151.234`). Cloud Run no tiene IP fija, así que hoy probablemente acepta `%`. Conviene cerrarlo a esa IP después del cutover.
- **RAM compartida.** La VM ya corre Pelican, MariaDB, Redis, Vault, el bot, Caddy, frps, penpot, mochi, OmniRoute y llama.cpp. El web suma hasta ~900 MiB (768 + 128). Comprobar `free -h` antes.
- **Crons duplicados durante la migración.** Cada proceso de la API programa sus `node-cron`.
  - Mientras Cloud Run y OCI corren a la vez, la limpieza semanal de noticias puede ejecutarse en los dos.
  - Elige por pocas vistas y después borra por ID, así que una noticia que gana vistas entre medio se borra igual.
  - Mitigación: que la convivencia dure poco y no coincida con el domingo a las 00:00. Arreglo de fondo (follow-up): elegir un solo planificador, o volver a comprobar las vistas al borrar.
- **Crons con la API siempre encendida.** Tras el cutover, la limpieza semanal y la diaria pasan a correr de verdad, porque en Cloud Run con escala a 0 podían no dispararse.
- **Proxy `/api/` del nginx de la SPA (previo).** `deploy/nginx/nginx.conf` envía `/api/` a `http://backend:3001` resolviendo con 8.8.8.8. Eso ya falla en Cloud Run: `FlashBountyBanner` pide `/api/bounties/active` relativo y muestra su bounty de demo. En OCI pasa lo mismo. Arreglo (follow-up): que el cliente use `VITE_API_URL`.
- **Versiones distintas en las dos copias.** `deploy.yml` no tiene grupo de concurrencia: dos pushes seguidos pueden dejar Cloud Run y OCI en SHAs distintos. Antes del cutover, comprobar que los dos sirven el mismo SHA.
- **IPv6 en la VM.** `cloudflare_only` admite rangos privados para poder probar desde la VM. Si la VM tuviera IPv6 público y Docker sin IPv6, el userland-proxy entregaría las conexiones IPv6 con la IP del gateway Docker (privada) y saltarían el filtro. Comprobar que la VM no tiene IPv6 público (hoy la zona no tiene AAAA a la VM).

## Lista de cutover

> Cada casilla marcada con ⚠ toca infraestructura real: se hace a mano y con la
> decisión correspondiente confirmada.

### A. Preparar la VM (sin impacto: el DNS sigue en Google)

- [ ] ⚠ Revisar Vault en la VM (`docker inspect crystaltides-vault`, `.env`): modo, token root, persistencia. Decidir D5.
- [ ] Comprobar memoria libre (`free -h`), disco (`df -h /var/lib/docker`) y que la VM no tiene IPv6 público (`ip -6 addr show scope global`).
- [ ] ⚠ Crear el usuario `deploy` (en el grupo `docker`) y `/opt/crystaltides/web`, con dueño `deploy`.
- [ ] Copiar a esa carpeta `deploy/oracle-cloud/web/{compose.yml,deploy.sh}` y dejar `deploy.sh` ejecutable.
- [ ] Crear `api.env` desde `api.env.example`: el contenido no secreto del GitHub secret `ENV_FILE` más `TRUST_PROXY_HOPS=1`.
- [ ] Crear `api.secrets.env` (0600) según D5.
  - Modo B: exportar desde Vault con `vault kv get -format=json secret/crystaltides | jq -r '.data.data | to_entries[] | "\(.key)=\u0027\(.value)\u0027"' > api.secrets.env`.
  - Revisar que ningún valor tenga comillas simples ni saltos de línea reales.
- [ ] ⚠ Generar el par de claves de CI (`ssh-keygen -t ed25519 -C gha-deploy-oci`). Poner la pública en `~deploy/.ssh/authorized_keys` con el prefijo `command="/opt/crystaltides/web/deploy.sh",restrict`.
- [ ] Comprobar que la clave no abre shell: `ssh -i key deploy@vm` debe responder con el `usage` de `deploy.sh` y salir.
- [ ] ⚠ Crear en Cloudflare un certificado **Origin CA** para `crystaltidessmp.net, *.crystaltidessmp.net` (D4). Dejarlo en `deploy/oracle-cloud/certs/cloudflare-origin.{pem,key}` de la VM, con la clave en 0600.
- [ ] ⚠ Actualizar en la VM `Caddyfile` y `compose.yml` del plano de control (montaje `./certs`) y recrear solo Caddy: `docker compose up -d caddy`.
  - Comprobar que panel, bot y mochi siguen respondiendo.
- [ ] ⚠ Permitir la IP de la VM en el usuario MySQL de `MC_DB_*`.

### B. Primer despliegue en OCI (sin impacto)

- [ ] ⚠ GitHub → environment `oci-production`: secretos `OCI_SSH_HOST`, `OCI_SSH_USER` (`deploy`), `OCI_SSH_KEY` (privada) y `OCI_SSH_KNOWN_HOSTS` (`ssh-keyscan -t ed25519 <host>`, verificado contra la huella de la VM).
- [ ] ⚠ Variable de repo `OCI_DEPLOY_ENABLED=true`.
- [ ] Lanzar `Build and Deploy to OCI` por dispatch en `main` (backend y frontend). Esto requiere que el workflow ya esté en `main`.
- [ ] En la VM: `./deploy.sh status`. Ambos servicios deben estar `healthy`.
- [ ] En la VM, probar a través de Caddy. Entra porque la conexión llega a Caddy desde el gateway de Docker, que es un rango privado admitido por `cloudflare_only`:
  - `curl -k --resolve api.crystaltidessmp.net:443:127.0.0.1 https://api.crystaltidessmp.net/api/system/health` → 200.
  - `curl -k --resolve crystaltidessmp.net:443:127.0.0.1 -I https://crystaltidessmp.net/` → 200, con CSP.
- [ ] Logs de la API: `✅ [Vault] Loaded N secrets` (modo A) o el fallback a `.env` (modo B), y ningún `❌ [Config]`.
- [ ] Desde fuera, `curl -m 5 https://150.136.151.234 -k -H 'Host: api.crystaltidessmp.net'` debe cortarse: solo entra Cloudflare.

### C. Cutover (minutos; Cloudflare propaga al instante)

- [ ] Comprobar que Cloud Run y OCI sirven el mismo SHA: la última ejecución verde de `deploy.yml` y de `deploy-oci.yml` sobre el mismo commit, y `./deploy.sh status` en la VM.
- [ ] Evitar el domingo a las 00:00 (limpieza semanal) mientras convivan las dos copias.
- [ ] Anotar los registros actuales para el rollback (ver [abajo](#registros-dns-actuales-para-rollback)).
- [ ] ⚠ `api.crystaltidessmp.net`: CNAME `ghs.googlehosted.com` → **A `150.136.151.234`, con proxy**.
- [ ] Probar la API real: `/api/system/health`, login, una encuesta y el WebSocket `/ws` del plugin (en los logs de CrystalCore: conexión WS aceptada).
- [ ] ⚠ `crystaltidessmp.net`: borrar las 3 A y las 4 AAAA de Google → **una A `150.136.151.234`, con proxy**. `www` sigue siendo CNAME al apex.
- [ ] Probar la SPA (portada, login con Supabase, panel admin) y que el frontend llame a `api.crystaltidessmp.net` sin errores de CSP.
- [ ] Vigilar 1 h los logs (`docker logs -f crystaltides-api`), la RAM de la VM y los 5xx en Cloudflare Analytics.

### D. Después del cutover

- [ ] Cambiar `CLAUDE.md` y `docs/operations/CI_CD.md` para que digan OCI.
- [ ] Cerrar el usuario MySQL a la IP de la VM.
- [ ] ⚠ Ventana aparte (D6): generar `WEBBRIDGE_COMMAND_SECRET` (≥ 32 caracteres) y ponerlo a la vez en la API (Vault o `api.secrets.env`) y en el `config.yml` de CrystalCore.
  - Reiniciar la API y el plugin.
  - Comprobar que un comando firmado se ejecuta y que uno sin firmar se rechaza.
- [ ] Arreglar Vault (almacenamiento persistente, unseal y token root revocado) y, si se elige, pasar la API al modo A.

## Rollback

| Situación                                  | Acción                                                                                                                                          | Tiempo  |
| :----------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------- | :------ |
| Una versión nueva falla en OCI             | `deploy.sh` vuelve sola a la anterior; si eso también falla, lo dice (`ROLLBACK FAILED`). A mano: `./deploy.sh rollback api` (o `web`) en la VM | ~1 min  |
| OCI falla tras el cutover (VM, Caddy, red) | Restaurar en Cloudflare los registros de abajo. Cloud Run sigue desplegado y al día porque `deploy.yml` no se ha tocado                         | ~1 min  |
| Ya se apagó Cloud Run                      | `terraform apply` de `deploy/gcp/terraform` + dispatch de `deploy.yml` (requiere WIF o la clave aún vivos)                                      | ~20 min |

### Registros DNS actuales (para rollback)

Zona `crystaltidessmp.net`, todos con proxy de Cloudflare:

- `crystaltidessmp.net` A: `216.239.32.21`, `216.239.34.21`, `216.239.38.21`
- `crystaltidessmp.net` AAAA: `2001:4860:4802:32::15`, `2001:4860:4802:34::15`, `2001:4860:4802:36::15`, `2001:4860:4802:38::15`
- `api.crystaltidessmp.net` CNAME: `ghs.googlehosted.com`
- `www.crystaltidessmp.net` CNAME: `crystaltidessmp.net` (no cambia)

## 6. Retiro de GCP (más adelante, con confirmación)

Nada de esto se hace sin confirmarlo explícitamente.

1. Desactivar el despliegue a Cloud Run: borrar `.github/workflows/deploy.yml` y `apps/web-client/src/__tests__/config/deploy-workflow.test.ts`, y quitar `OCI_DEPLOY_ENABLED` si se deja OCI como único destino.
2. Borrar los domain mappings y los servicios de Cloud Run, y vaciar Artifact Registry. Hacerlo con un `terraform plan` revisado en `deploy/gcp/terraform`.
3. Retirar WIF, `github-deployer`, la clave JSON de `GCP_CREDENTIALS`, el secreto `vault-token` y los GitHub secrets `GCP_CREDENTIALS` y `ENV_FILE`.
4. **No borrar el proyecto** mientras la API use la clave de Gemini o la cuenta de servicio de Calendar que vivan en él. Moverlas antes (Gemini: clave de AI Studio; Calendar: otra cuenta de servicio).
