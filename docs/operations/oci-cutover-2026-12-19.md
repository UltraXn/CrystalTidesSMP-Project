# Cutover de la web a OCI — 2026-12-19

Registro de lo que se hizo de verdad el día del traslado. El plan está en
[`oci-web-migration.md`](oci-web-migration.md) y el diseño de Vault en
[`vault-oci.md`](vault-oci.md). Este documento dice en qué se desvió la ejecución del
plan, cómo quedó todo y qué falta.

> Aquí no hay secretos. Los tokens, las claves de unseal y el root token nunca se
> escribieron en el repo, el chat ni los logs.

## Por qué se hizo hoy

- **00:58 UTC.** La cuenta de facturación de GCP `CrystalTidesSMP` apareció **cerrada**
  (`open: False`). Cloud Run dejó de servir el backend, la web y su Vault con
  "billing is disabled for this project". `crystaltidessmp.net` y `api.` respondían 500/503.
- Se descartó reabrir la facturación y se saltó directo a OCI, sin la convivencia con
  Cloud Run que preveía el plan.

## Hallazgos que cambiaron el plan

| Hallazgo                                                                                                                                                                                    | Consecuencia                                                                                                                                               |
| :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | :--------------------------------------------------------------------------------------------------------------------------------------------------------- |
| El backend de Cloud Run **no** leía el Vault de la VM. Leía otro Vault en Cloud Run (`crystaltides-vault`, almacenamiento en el bucket GCS `crystaltides-vault-storage`)                    | Ese Vault quedó inaccesible con la facturación. La única copia accesible de los secretos era el Vault dev de la VM                                         |
| El Vault dev de la VM usaba el token root por defecto `crystaltides-root-token`, que estaba en el repo público, y `vault.crystaltidessmp.net` apuntaba directo a la VM, sin proxy ni filtro | Los 40 secretos estaban **legibles desde internet**. No había logs de acceso: no se puede descartar que alguien los haya leído → rotarlos (ver Pendientes) |
| La copia de la VM no era la configuración de producción: `NODE_ENV=development`, `MOCK_DATABASE=true`, sin `COOKIE_SECRET` ni `TOTP_ENCRYPTION_KEY`                                         | Se importó una versión corregida (abajo)                                                                                                                   |
| El `compose.yml` y el `Caddyfile` de la VM no coinciden con los del repo: la VM aloja además neroultranix, sonarqube, veticlinic, mochi, etc.                                               | No se copió ningún archivo del repo encima. Solo se cambiaron el servicio `vault` y los bloques nuevos de Caddy                                            |
| La VM no tenía `docker buildx`, y los Dockerfiles usan `RUN --mount`                                                                                                                        | Se instaló `docker-buildx` desde el repositorio oficial de Ubuntu                                                                                          |

## Qué se hizo, en orden

1. **Inventario** de Vault (solo lectura): una sola ruta (`secret/crystaltides`, 40 claves),
   un solo token (el root dev), sin políticas propias.
2. **Export** de las 40 claves a RAM (`/dev/shm/vault-migration`, 0600).
3. **Vault a modo servidor.** En `~/oracle-cloud/compose.yml` se reemplazó solo el servicio
   `vault` por el del repo (`command: server`, `vault/vault.hcl`, volumen `vault-raft`). Copia
   previa: `compose.yml.bak-vault-2026-12-19`. Se recreó con `docker compose up -d --no-deps vault`.
4. **Init y unseal**, hechos por Neroferno en su terminal: Shamir 3 claves, umbral 2.
5. **Import corregido** a `secret/crystaltides`, sobre las 40 claves del export:
   - `NODE_ENV=production`;
   - sin `MOCK_DATABASE`;
   - `COOKIE_SECRET` nuevo y aleatorio: se invalidaron las sesiones de cookie;
   - `BOT_API_URL=http://crystaltides-bot:3002`, el bot que ya corría en la VM.
6. **Política `crystaltides-web-server`** (solo lectura de `secret/data/crystaltides`) y un
   token huérfano periódico de 720 h, `web-server-oci`. Comprobado: lee y no puede escribir.
   No se creó token para Cloud Run.
7. **Snapshot raft** cifrado, guardado fuera de la VM, en el PC de Neroferno
   (`C:\Users\nacho\vault-backups\`).
8. **Imágenes arm64 construidas en la VM** desde `develop` en `a37648771e99` (`~/crystaltides-src`):
   - `ghcr.io/ultraxn/crystaltides-api:a376487…` (615 MB);
   - `ghcr.io/ultraxn/crystaltides-web:a376487…` (159 MB), con `VITE_API_URL=https://api.crystaltidessmp.net/api`.

   No están publicadas en GHCR: solo existen en la VM.

9. **Stack web** en `/opt/crystaltides/web`. Tiene `compose.yml` y `deploy.sh` del repo,
   y además:
   - `.env` con `API_TAG` y `WEB_TAG`;
   - `api.env`: `TRUST_PROXY_HOPS=1` y `VAULT_ADDR=http://crystaltides-vault:8200`;
   - `api.secrets.env`: solo `VAULT_TOKEN`.

   Los tres son 0600. Todo lo demás lo carga la API desde Vault.

10. **Caddy**: se añadieron al `Caddyfile` de la VM los bloques `crystaltidessmp.net,
www.crystaltidessmp.net` → `crystaltides-web:8080` y `api.crystaltidessmp.net` →
    `crystaltides-api:3001`, ambos con `import cloudflare_only`. Copia previa:
    `Caddyfile.bak-oci-web-2026-12-19`. Certificados de **Let's Encrypt**, emitidos a través del
    proxy de Cloudflare: no hizo falta el Origin CA (D4) porque la zona tiene
    `always_use_https` apagado.
11. **DNS** en Cloudflare, todos los registros proxied:
    - `crystaltidessmp.net`: de 3 A y 4 AAAA de Google a un A `150.136.151.234`;
    - `api.crystaltidessmp.net`: de CNAME `ghs.googlehosted.com` a A `150.136.151.234`;
    - `www`: sin cambios (CNAME al apex).

## Estado final verificado

- `https://crystaltidessmp.net`, `www.` y `https://api.crystaltidessmp.net/api/system/health`
  responden 200 por Cloudflare, en menos de 1 s. La SPA carga en el navegador.
- `/api/system/ready` responde `degraded`: Supabase `ok`, MySQL `down` (ver Pendientes).
- La API cargó los 40 secretos de Vault: `✅ [Vault] Loaded 40 secrets`.
- Ir directo a la IP de la VM con el `Host` de la web queda cortado (`abort`).
- Vault: modo `server`, raft, sin sellar. El root dev por defecto ya no existe.
- Producción ahora corre **`develop`**. Cloud Run corría `main`, que va unos 320 commits por detrás.

## Pendientes

Por prioridad:

1. **Rotar los secretos expuestos.** El token root público daba acceso a los 40. Lo primero:
   `SUPABASE_SERVICE_ROLE_KEY`, `DISCORD_TOKEN`, `R2_ACCESS_KEY` y `R2_SECRET_KEY`,
   `ADMIN_JWT_SECRET`, `TWITCH_CLIENT_SECRET`, `KOFI_VERIFICATION_TOKEN`, `BOT_API_KEY`, las
   contraseñas de MySQL (`MC_DB_*`, `CP_DB_*`) y los webhooks de Discord. Después de cada
   rotación, `vault kv patch` y reiniciar `crystaltides-api`.
2. **MySQL del juego** (`MC_DB_HOST` 38.46.219.3): permitir el usuario desde `150.136.151.234`.
   Hoy MariaDB lo rechaza, y fallan la vinculación de Minecraft, el gacha y las estadísticas.
3. **Cerrar Vault**:
   - revocar el root token de `operator init`;
   - borrar `/dev/shm/vault-migration` con `shred`;
   - quitar del `Caddyfile` el bloque `vault.crystaltidessmp.net` y el registro DNS `vault`
     (ya nada externo lo usa);
   - probar reinicio y unseal (criterio 5.1 de `vault-oci.md`).
4. **`TOTP_ENCRYPTION_KEY`**: no estaba en la copia de la VM. Hasta definirla, el 2FA
   responde 503. Recuperarla del Vault de Cloud Run (bucket GCS, necesita sus claves de
   unseal y facturación activa) o generar una nueva. Una nueva obliga a volver a enrolar
   el 2FA.
5. **Pipeline de deploy**: environment `oci-production` con los secretos `OCI_SSH_*`,
   la variable `OCI_DEPLOY_ENABLED=true`, la clave SSH con forced command a `deploy.sh`
   y el usuario `deploy`. Hasta entonces, cada deploy se hace a mano en la VM (abajo).
6. **Bug previo**: `apps/web-client/src/components/Hero/index.tsx` pide `${apiUrl}/status`,
   que da 404. La ruta es `/api/server/status`.
7. **Swap**: la VM usa 3,1 GB de 4 GB de swap, y Vault corre con `disable_mlock`. Valorar
   más RAM o el auto-unseal con OCI KMS.
8. **Retiro de GCP** (sección 6 de `oci-web-migration.md`), cuando se decida qué hacer con
   el bucket `crystaltides-vault-storage`.

## Operación

**Tras cualquier reinicio de la VM o de Vault, la web queda caída hasta el unseal**: la
API reintenta cada 10 s.

```bash
ssh oci
docker exec -it crystaltides-vault vault operator unseal   # clave 1
docker exec -it crystaltides-vault vault operator unseal   # clave 2
```

**Deploy**: `main` es la única rama de producción. Cada push a `main` despliega solo
(`.github/workflows/deploy-oci.yml`); para repetir un despliegue, ejecuta ese workflow a mano
(`workflow_dispatch`) desde `main`.

**Deploy manual** (solo si el pipeline no está disponible), siempre desde `main`:

```bash
ssh oci
cd ~/crystaltides-src && git fetch --depth 1 origin main && git reset --hard origin/main
SHA=$(git rev-parse HEAD)
docker buildx build --load -f apps/web-server/Dockerfile -t ghcr.io/ultraxn/crystaltides-api:$SHA .
cd /opt/crystaltides/web && sed -i "s/^API_TAG=.*/API_TAG=$SHA/" .env && docker compose up -d --wait api
```

(Lo mismo para la web, con `apps/web-client/Dockerfile`, los tres `--build-arg VITE_*` y `WEB_TAG`.)

## Rollback

- **DNS**: los registros de Google están en la sección "Registros DNS actuales" de
  `oci-web-migration.md`. Solo sirven si se reactiva la facturación de GCP.
- **Caddy**: `cp Caddyfile.bak-oci-web-2026-12-19 Caddyfile` y `caddy reload`.
- **Vault**: el Vault dev no se puede recuperar (vivía en memoria). El respaldo es el
  snapshot raft más las claves de unseal.
