# Vault y FRP en la VM de OCI

Endurecimiento de `deploy/oracle-cloud/`: Vault deja el modo dev y el token de FRP sale del
repo. Es el primer paso del cutover a OCI del
[PR #29](https://github.com/UltraXn/CrystalTidesSMP-Project/pull/29)
(`docs/operations/oci-web-migration.md`, riesgo "Vault en modo dev").

> **Nada de esto está aplicado en la VM.** Los pasos marcados con ⚠ cambian producción,
> rotan credenciales o tocan DNS: se hacen solo con confirmación explícita.

## Problemas que resuelve

| Antes                                                                                 | Después                                                                                    |
| :------------------------------------------------------------------------------------ | :----------------------------------------------------------------------------------------- |
| `server -dev`: todo en memoria; un reinicio borra los secretos                        | Modo servidor con almacenamiento **raft** en el volumen `vault-raft`                       |
| Token root por defecto de `VAULT_DEV_ROOT_TOKEN_ID` escrito en el repo público        | Sin token por defecto. El root de `operator init` se **revoca** tras configurar            |
| `vault.crystaltidessmp.net` en DNS sin proxy y con toda la API de Vault abierta       | Con proxy de Cloudflare, Caddy solo acepta IPs de Cloudflare y solo 3 rutas                |
| Token de FRP en claro en `frps.toml`, `frpc.toml.*`, `frpc.toml` y `frpc.toml.remote` | Plantilla `{{ .Envs.FRP_AUTH_TOKEN }}`; el valor vive en `.env` (VM) y en el entorno local |
| Si faltaba el token, frps habría arrancado igual                                      | `compose` falla si `FRP_AUTH_TOKEN` está vacío                                             |

Quitar los valores del repo **no los invalida**: siguen en el historial de git. Por eso el
token de FRP se debe rotar ([abajo](#rotar-el-token-de-frp)). El root por defecto de Vault
deja de servir en cuanto el modo dev desaparece.

## Diseño de Vault

- **Configuración**: `deploy/oracle-cloud/vault/vault.hcl`, montada en solo lectura.
- **Almacenamiento**: `raft` integrado, un nodo (`crystaltides-vault-1`), en el volumen
  nuevo `vault-raft`. Se eligió raft frente a `file` porque permite snapshots en caliente
  (`vault operator raft snapshot save`) y es el backend que recomienda HashiCorp. El volumen
  viejo `vault-data` nunca guardó nada (el modo dev vive en memoria) y no se borra.
- **Red**: escucha en `0.0.0.0:8200` sin TLS, pero **no publica puertos**. Solo es
  alcanzable desde `pelican-network`. El TLS externo lo pone Caddy.
- **`disable_mlock = true`**: lo recomienda HashiCorp con raft. Sin mlock, la memoria de
  Vault puede ir a swap, así que la VM no debería tener swap (`swapon --show`).
  `SKIP_SETCAP` evita que el entrypoint pida `IPC_LOCK`, que ya no hace falta.
- **Healthcheck**: `vault status` sale con código 2 si está sellado. _Unhealthy_ = sellado o caído.
- **Imagen**: sigue en `hashicorp/vault:1.15.0`. Actualizarla es un cambio aparte.

Probado en local con la misma imagen y el mismo `vault.hcl`: init 3/2, unseal, KV v2,
import por stdin, política `crystaltides-web-server` (lee, escribe → `permission denied`,
renueva), reinicio → sellado → unseal → los datos siguen, snapshot y revocación del root.

### Unseal

Shamir con **3 claves y umbral 2**. Ninguna clave va al repo, al `.env` ni a la VM:

- Clave 1: gestor de contraseñas (1Password).
- Clave 2: copia offline (papel o USB cifrado).
- Clave 3: un segundo dispositivo o persona de confianza del staff.

Tras **cada** reinicio del contenedor o de la VM, Vault queda sellado y la API no arranca
(reintenta cada 10 s) hasta que alguien haga:

```bash
docker exec -it crystaltides-vault vault operator unseal   # pide la clave sin mostrarla
docker exec -it crystaltides-vault vault operator unseal   # segunda clave distinta
docker exec crystaltides-vault vault status                # Sealed: false
```

El prompt interactivo evita que la clave quede en el historial del shell. Nunca pasarla
como argumento.

**Alternativa (follow-up):** auto-unseal con OCI KMS (`seal "ocikms"` usando instance
principal). Así no hace falta intervención humana tras un reinicio, a cambio de depender
de OCI Vault/KMS. Revisar el coste antes de adoptarlo.

### Token root

El root que entrega `operator init` solo se usa durante el runbook y se revoca al final
(`vault token revoke -self`). Cuando haga falta administrar algo (otra política, otro
token, rotar), se regenera con las claves de unseal y se vuelve a revocar:

```bash
V="docker exec -it crystaltides-vault vault"
$V operator generate-root -init                 # anota Nonce y OTP
$V operator generate-root                       # clave 1 (pide la clave)
$V operator generate-root                       # clave 2 → devuelve "Encoded Token"
$V operator generate-root -decode=<encoded> -otp=<otp>   # token root temporal
# ... administrar ...
docker exec -e VAULT_TOKEN=<root> crystaltides-vault vault token revoke -self
```

### Backups

Un snapshot de raft está cifrado con la clave de Vault: sin las claves de unseal no sirve
de nada. Aun así, se guarda fuera de la VM. Hacer uno tras el import y tras cada cambio de
secretos (necesita token root o una política con `read` en `sys/storage/raft/snapshot`):

```bash
docker exec -e VAULT_TOKEN=<root> crystaltides-vault vault operator raft snapshot save /tmp/vault.snap
docker cp crystaltides-vault:/tmp/vault.snap ./vault-$(date +%F).snap
docker exec crystaltides-vault rm /tmp/vault.snap
```

Restaurar: `vault operator raft snapshot restore -force <archivo>` sobre un Vault
inicializado y sin sellar.

## Exposición

| Opción                                     | Valoración                                                                                                                                                             |
| :----------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Solo red Docker**                        | La mejor: Vault no existe fuera de la VM. Solo es posible **después del cutover**, cuando la API corre en OCI y lee `http://crystaltides-vault:8200` (PR #29, modo A). |
| Restringir por IP de origen                | Descartada: Cloud Run no tiene IP de salida fija. Fijarla exige Serverless VPC Connector + Cloud NAT (infra y coste nuevos para algo temporal).                        |
| **Cloudflare + lista blanca (transición)** | Lo que implementa este cambio mientras Cloud Run siga leyendo Vault por internet.                                                                                      |

Configuración de transición (`deploy/oracle-cloud/Caddyfile`, bloque `vault.crystaltidessmp.net`):

1. El registro DNS pasa a **proxied** (nube naranja) y Caddy corta (`abort`) toda conexión
   que no venga de IPs de Cloudflare. Así nadie llega directo a la IP de la VM. Los rangos
   son los de `apps/web-server/utils/clientIp.ts` (comprobado que coinciden).
2. Solo pasan las rutas que usa `apps/web-server/services/vaultService.ts`:
   `GET /v1/sys/health`, `GET /v1/secret/data/crystaltides` y
   `POST /v1/auth/token/renew-self`. Todo lo demás (`sys/*`, `auth/*`, UI…) da 404. La
   administración se hace con `docker exec` por SSH.
3. El certificado de origen sigue siendo el de Let's Encrypt que ya gestiona Caddy. Con
   proxy, la renovación HTTP-01 pasa por Cloudflare: funciona porque las IPs de Cloudflare
   están permitidas y `always_use_https` está apagado en la zona. Si se adopta el
   certificado Origin CA del PR #29, se puede importar aquí también.

Opcional en Cloudflare: una regla WAF que bloquee `vault.crystaltidessmp.net` si el ASN de
origen no es de Google (Cloud Run sale por ASN de Google).

Verificado con `caddy adapt`: el orden efectivo es cabeceras → `abort` → 404 → `reverse_proxy`.

**Tras el cutover:** borrar el bloque de Caddy y el registro DNS `vault`, y revocar el
token de Cloud Run. Vault queda solo en la red Docker.

## FRP

- `frps.toml` y los `frpc.toml*` usan `token = "{{ .Envs.FRP_AUTH_TOKEN }}"`, una plantilla
  que frp (≥ 0.52) resuelve al arrancar.
- **VM**: `FRP_AUTH_TOKEN` en `deploy/oracle-cloud/.env` (plantilla en `.env.example`,
  ignorado por git, `chmod 600`). `compose.yml` lo pasa al contenedor con `:?`, así que
  `docker compose` falla si falta. Ojo: eso aplica a **cualquier** comando de compose, no
  solo a frps.
- **Laptop** (PowerShell): `$env:FRP_AUTH_TOKEN = '...'; frpc -c frpc.toml`. Para
  persistirlo, una variable de usuario de Windows, nunca el archivo.
- **Celular (Termux)**: `export FRP_AUTH_TOKEN='...'` en `~/local-spy/start_spy.sh` o en
  un `~/.frp_env` con `chmod 600` que el script cargue. Ese archivo no está en este repo.
- Probado en local con `fatedier/frps:v0.54.0` y `frpc:v0.54.0`: con el mismo token hace
  login, con uno distinto lo rechaza ("token in login doesn't match").

`frpc.toml` y `frpc.toml.remote` (raíz) apuntan a otro frps (`205.209.111.190:50960`) que
no se gestiona aquí. Si ese servidor usa el mismo token, también hay que rotarlo allí.

### Rotar el token de FRP

⚠ Corta los túneles (Minecraft vía frp, Wings, local-spy) hasta que los clientes tengan el
token nuevo. Hacerlo en una ventana tranquila y con confirmación.

```bash
openssl rand -base64 32                           # token nuevo, guardarlo en el gestor
# VM: editar deploy/oracle-cloud/.env → FRP_AUTH_TOKEN=<nuevo>
docker compose up -d frps                         # recrea frps con el token nuevo
docker compose logs --tail=20 frps
```

Después, actualizar la variable en la laptop y en el celular y reiniciar `frpc` en ambos.
Comprobar en los logs de frps `client login info` de cada cliente.

## Runbook de migración

Orden: **0** inventario → **1** `.env` de FRP → **2** exposición → **3** migrar Vault →
**4** token de Cloud Run → **5** cerrar. Los pasos 1 y 2 no tocan los secretos y se pueden
hacer otro día. El 3 y el 4 van seguidos.

Hacer la migración de Vault fuera de horas punta. Las instancias de Cloud Run ya
arrancadas tienen los secretos en memoria y siguen funcionando. Solo fallan los _cold
starts_ entre el paso 3 y el 4 (reintentan cada 10 s).

### 0. Inventario (solo lectura, en la VM)

```bash
cd ~/oracle-cloud            # o donde viva el compose real
# El compose real puede no ser igual al del repo (hay una copia distinta en la raíz).
diff compose.yml <ruta-al-repo>/deploy/oracle-cloud/compose.yml
docker inspect crystaltides-vault --format '{{.Config.Cmd}} {{.Config.Image}}'   # ¿-dev?
docker volume ls | grep -i vault
swapon --show; free -h
```

Token root del modo dev, en una variable y sin imprimirlo:

```bash
ROOT_DEV=$(docker exec crystaltides-vault printenv VAULT_DEV_ROOT_TOKEN_ID)
D="docker exec -i -e VAULT_TOKEN=$ROOT_DEV crystaltides-vault vault"
$D secrets list
$D kv list secret/             # ¿hay más que crystaltides?
$D policy list
$D auth list
$D list auth/token/accessors   # cuántos tokens existen
```

Qué token usa Cloud Run (desde la laptop con `gcloud`; antes del paso 2, porque luego
`lookup-self` queda bloqueado):

```bash
curl -s -H "X-Vault-Token: $(gcloud secrets versions access latest --secret=vault-token --project=crystaltides-prod)" \
  https://vault.crystaltidessmp.net/v1/auth/token/lookup-self | jq '.data | {display_name, policies, period, orphan}'
```

Si `policies` incluye `root`, Cloud Run usa el token root del modo dev. Importa para el
rollback.

### 1. `.env` de FRP (sin rotar)

Cualquier `docker compose` del nuevo `compose.yml` exige `FRP_AUTH_TOKEN`. Para no cambiar
dos cosas a la vez, al principio se usa el valor **actual** (el que estaba en el repo). La
rotación va después y por separado.

```bash
umask 077
cp .env .env.bak.$(date +%F) 2>/dev/null
printf 'FRP_AUTH_TOKEN=%s\n' '<token actual>' >> .env     # con espacio delante: no va al historial
chmod 600 .env
```

Copiar a la VM `compose.yml`, `frps.toml` y `vault/vault.hcl` de este cambio. **Todavía
no** el `Caddyfile` (paso 2).

> ⚠ Desde aquí, **nunca** `docker compose up -d` sin nombrar el servicio: recrearía Vault
> en modo servidor y borraría el Vault dev en memoria antes del export (paso 3.1).

```bash
docker compose config -q && docker compose up -d frps   # recrea solo frps: corte de segundos
docker compose logs --tail=20 frps                      # los clientes vuelven a hacer login
```

### 2. Exposición ⚠ (DNS)

1. Cloudflare → DNS → registro `vault` → **Proxied**. Esperar a que
   `dig +short vault.crystaltidessmp.net` devuelva IPs de Cloudflare.
2. Comprobar que Cloud Run sigue leyendo (logs del backend, o el `curl` de
   `/v1/sys/health` a través de Cloudflare).
3. Solo entonces copiar el `Caddyfile` nuevo **con `cp` encima del existente** (no `mv`
   ni un editor que cree otro archivo: el bind mount de un solo archivo seguiría viendo el
   viejo) y recargar:

   ```bash
   docker compose exec caddy caddy validate --config /etc/caddy/Caddyfile
   docker compose exec caddy caddy reload --config /etc/caddy/Caddyfile
   ```

4. Verificar:

   ```bash
   curl -s -o /dev/null -w '%{http_code}\n' https://vault.crystaltidessmp.net/v1/sys/health        # 200
   curl -s -o /dev/null -w '%{http_code}\n' https://vault.crystaltidessmp.net/v1/sys/seal-status   # 404
   curl -s -o /dev/null -w '%{http_code}\n' https://vault.crystaltidessmp.net/ui/                  # 404
   curl -sv --resolve vault.crystaltidessmp.net:443:150.136.151.234 https://vault.crystaltidessmp.net/v1/sys/health  # conexión cortada
   ```

Si el 1 se hace al revés (Caddy antes que el DNS), Cloud Run queda bloqueado: volver al
`Caddyfile` anterior y recargar.

### 3. Migrar Vault ⚠ (sin vuelta atrás para el contenido en memoria)

**3.1 Exportar** (con el Vault dev aún vivo). El export va a RAM (`/dev/shm`), no a disco.
No reiniciar la VM hasta terminar.

```bash
umask 077; M=/dev/shm/vault-migration; mkdir -p $M
$D kv get -format=json -mount=secret crystaltides | jq '.data.data' > $M/crystaltides.json
jq 'keys | length' $M/crystaltides.json            # anota el número de claves
# Si el inventario mostró más rutas bajo secret/, exportarlas igual (una por archivo).
$D policy read crystaltides-web-server > $M/policy-web-server.hcl 2>/dev/null || true
```

No seguir si `crystaltides.json` está vacío o el número de claves no cuadra con lo esperado.

**3.2 Cambiar a modo servidor.** Aquí se pierde el Vault en memoria.

```bash
docker compose up -d vault          # recrea el contenedor con vault.hcl y vault-raft
docker compose ps vault             # unhealthy = sellado y sin inicializar: correcto
```

**3.3 Inicializar.** La salida tiene las 3 claves y el root: copiarlas directamente al
gestor de contraseñas y a sus destinos ([Unseal](#unseal)). No guardarla en ningún archivo.

```bash
docker exec -it crystaltides-vault vault operator init -key-shares=3 -key-threshold=2
docker exec -it crystaltides-vault vault operator unseal     # clave 1
docker exec -it crystaltides-vault vault operator unseal     # clave 2
read -rs ROOT && export ROOT                                 # pega el Initial Root Token
R="docker exec -i -e VAULT_TOKEN=$ROOT crystaltides-vault vault"
```

**3.4 Importar y configurar.**

```bash
$R secrets enable -path=secret -version=2 kv         # en modo dev venía hecho; aquí no
$R kv put -mount=secret crystaltides - < $M/crystaltides.json
$R kv get -format=json -mount=secret crystaltides | jq '.data.data | keys | length'   # = 3.1
$R policy write crystaltides-web-server - < <ruta-al-repo>/deploy/vault/web-server.hcl
```

**3.5 Token del backend** (el de Cloud Run; tras el cutover sirve el mismo u otro para OCI):

```bash
WT=$($R token create -orphan -policy=crystaltides-web-server -period=720h \
  -display-name=web-server-cloudrun -field=token)
docker exec -e VAULT_TOKEN=$WT crystaltides-vault vault kv get -mount=secret crystaltides >/dev/null && echo LEE
docker exec -e VAULT_TOKEN=$WT crystaltides-vault vault kv put -mount=secret crystaltides x=1   # permission denied
```

**3.6 Snapshot** ([Backups](#backups)) y guardarlo fuera de la VM.

### 4. Token nuevo en Cloud Run ⚠ (rotación)

El token anterior pertenecía al Vault dev y ya no existe: hasta este paso, los cold starts
de Cloud Run fallan.

```bash
# En la VM, pásalo a la laptop por un canal seguro (gestor de contraseñas), no por chat.
printf '%s' '<WT>' | gcloud secrets versions add vault-token --project=crystaltides-prod --data-file=-
gcloud run services update crystaltides-backend --region=us-central1 \
  --update-secrets=VAULT_TOKEN=vault-token:latest     # fuerza una revisión nueva
```

Comprobar en los logs `✅ [Vault] Loaded N secrets` (N = 3.1) y que `/api/system/ready`
responde 200. Después, deshabilitar en Secret Manager las versiones viejas de `vault-token`.

### 5. Cerrar

```bash
$R token revoke -self                     # revoca el root
unset ROOT ROOT_DEV WT
shred -u $M/* && rmdir $M
```

Probar un reinicio controlado (`docker compose restart vault`, unseal) cuando convenga,
para confirmar que los secretos persisten en la VM real.

### Rollback

- **Antes de 3.2** no ha cambiado nada: basta con no seguir.
- **Si 3.3–3.5 falla**: volver al servicio `vault` de `origin/develop` (modo dev) con el
  mismo `VAULT_DEV_ROOT_TOKEN_ID` y `docker compose up -d vault`. El modo dev ya trae
  `secret/`: basta con importar `$M/crystaltides.json` y reescribir la política. Si Cloud Run usaba el token root del modo dev (paso 0), vuelve a funcionar
  solo. Si usaba un token creado, hay que crear uno nuevo y hacer el paso 4 igualmente.
- **Exposición**: volver al `Caddyfile` anterior y recargar. El DNS proxied se puede dejar.
- Mientras `/dev/shm/vault-migration` exista, el contenido se puede recuperar. Por eso se
  borra solo en el paso 5.

## Follow-ups

- `compose.yml` de la raíz del repo es otra copia del stack, distinta de la de
  `deploy/oracle-cloud/` (`APP_URL`, `memory-limit.ini`, puerto 2022) y con el mismo Vault
  en modo dev. Decidir cuál es la buena y borrar la otra.
- Actualizar `hashicorp/vault:1.15.0` y fijar las imágenes por digest.
- Auto-unseal con OCI KMS ([Unseal](#unseal)).
- Snapshots periódicos automáticos con un token de política mínima.
