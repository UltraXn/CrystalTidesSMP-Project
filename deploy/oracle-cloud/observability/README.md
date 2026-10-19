# Observabilidad (experimental)

Prometheus y Grafana en la VM de OCI. Todo está apagado hasta que se configura.

```
Minecraft (laptop) ── CrystalCore :9225 (loopback) ──frp──▶ frps:8095 ◀── scrape ── Prometheus
web-server (Cloud Run) ── OTLP push ──▶ Caddy metrics.crystaltidessmp.net (basic auth) ──▶ Prometheus
Grafana ◀── Caddy grafana.crystaltidessmp.net
```

- El puerto 8095 de frps **no** se publica en `compose.yml`: solo lo ve Prometheus por la red Docker.
- Caddy solo deja pasar `POST /api/v1/otlp/v1/metrics`; la UI y la API de Prometheus no salen a internet.
- Cloud Run escala de 0 a N instancias, por eso web-server empuja en lugar de dejarse scrapear.

## Puesta en marcha

1. **DNS:** registros `grafana` y `metrics` hacia la IP de la VM.
2. **Token del plugin** (32 caracteres o más), el mismo en ambos lados:
   ```bash
   openssl rand -hex 32 > secrets/crystalcore_metrics_token
   ```
   En el servidor de Minecraft: `metrics.enabled: true` y ese token en `metrics.token` del
   `config.yml` de CrystalCore (o en la variable `METRICS_BEARER_TOKEN`).
3. **Túnel:** el proxy `crystalcore-metrics` ya está en `frpc.toml.laptop`; reinicia frpc.
4. **Credenciales del OTLP** en el `.env` de la VM:
   ```bash
   docker run --rm caddy:2-alpine caddy hash-password --plaintext '<contraseña>' | base64 -w0
   ```
   `OTLP_INGEST_USER=<usuario>`, `OTLP_INGEST_PASSWORD_HASH=<salida anterior>` y
   `GRAFANA_ADMIN_PASSWORD=<otra contraseña>`. El hash va en base64 porque compose interpreta
   el `$` del hash bcrypt.
5. **web-server:** las dos claves `OTEL_*` en Vault (ver `docs/operations/WEB_SERVER_SECRETS.md`).
6. `docker compose up -d prometheus grafana caddy`

## Comprobar

- Grafana → carpeta _CrystalTides_ → _CrystalTides · Servidor y web_.
- El tile **Exportador** en "Arriba" confirma que Prometheus llega al plugin por el túnel.
- El tile **Hilo principal** en "Congelado" con el exportador arriba significa que el servidor
  responde pero el hilo principal no avanza.

## Dashboard

`grafana/dashboards/crystaltides-overview.json` se genera con
`node grafana/build-dashboard.mjs grafana/dashboards/crystaltides-overview.json`; edita el script,
no el JSON. Los colores siguen una paleta validada para daltonismo contra la superficie oscura de
Grafana.
