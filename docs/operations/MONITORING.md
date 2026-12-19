# 📊 Monitorización

Lo que existe hoy para saber si el sistema está sano. La guía genérica anterior (Kubernetes, ELK,
Sentry) describía herramientas que el proyecto no usa; está archivada en
[`archive/MONITORING_GENERIC_2026-01.md`](../archive/MONITORING_GENERIC_2026-01.md).

## web-server (Cloud Run)

| Qué                        | Dónde                                                                         |
| :------------------------- | :---------------------------------------------------------------------------- |
| Vida del proceso           | `GET /api/system/health`: 200 incluso con Vault sellado (estado `degraded`)   |
| Listo para servir          | `GET /api/system/ready`: 503 hasta que Vault entrega los secretos             |
| Logs                       | Cloud Logging del servicio (salida estándar del contenedor)                   |
| Alertas de seguridad       | Webhook de Discord `DISCORD_SECURITY_WEBHOOK_URL` (honeypot y escáneres)      |
| Crash reports del launcher | Tabla de logs (`LAUNCHER_CRASH_REPORT`) y webhook `DISCORD_CRASH_WEBHOOK_URL` |

## Métricas: Prometheus + Grafana (experimental)

Plugin CrystalCore (TPS, MSPT, chunks, entidades, heap, hilo principal congelado) y latencia del
web-server por ruta, en un dashboard de Grafana en la VM de OCI. Está apagado por defecto y
pendiente de desplegar: puesta en marcha en
[`deploy/oracle-cloud/observability/README.md`](../../deploy/oracle-cloud/observability/README.md).

## Launcher

El Crash Doctor diagnostica cada cierre inesperado del juego y el jugador puede enviar el reporte
sanitizado (`POST /api/launcher/crash-report`).
