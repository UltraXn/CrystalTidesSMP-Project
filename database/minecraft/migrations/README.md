# Migraciones de Base de Datos - Minecraft (MySQL)

Este directorio contiene las migraciones para la base de datos MySQL utilizada por el servidor de Minecraft y el bridge web (`linked_accounts`, stats, etc.).

> **ADVERTENCIA:** Estas migraciones corresponden al motor **MySQL 8** del servidor de Minecraft. **NO** son migraciones de Supabase (PostgreSQL), las cuales residen en `database/web-server/migrations/`.

## Tiradas de Gacha

Aplica [20261218_gacha_roll_receipts.sql](20261218_gacha_roll_receipts.sql) antes
de actualizar la API. La tabla guarda los recibos que permiten reintentar cada
tirada. CrystalCore procesa los premios desde la cola existente de comandos.
La migración de entrega por proveedor queda reservada para la
[implementación experimental](../../../deploy/minecraft/reward-providers/README.md).
