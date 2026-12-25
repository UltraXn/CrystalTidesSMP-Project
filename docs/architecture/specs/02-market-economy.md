# 02. Economía de trigo y hierro

El piloto registra compras y ventas de `trigo` e `hierro` en un libro de operaciones de MariaDB. El saldo de una cuenta vinculada reside en `linked_accounts.gacha_balance`, compartido con la gacha web.

## Contrato

- El piloto requiere `marketplace.trades-enabled: true`. Cada operación valida vínculo, producto, cantidad, inventario y saldo. El guardado periódico del perfil guarda estadísticas y deja el saldo a las operaciones transaccionales.
- Una transacción bloquea la cuenta y registra un identificador único, el recurso, el sentido, las unidades y la variación exacta de KC. Debita una compra y registra una venta pendiente sin acreditar KC todavía. Solo una operación pendiente por cuenta puede pasar al inventario.
- Bukkit aplica el cambio de inventario en su hilo principal y solicita guardar los datos del jugador. CrystalCore exige observar un cambio en el archivo antes de confirmar la operación y acreditar una venta. Si el cambio se descarta antes de aplicarlo, revierte el débito que corresponda. Una interrupción ambigua queda pendiente y bloquea nuevas operaciones de esa cuenta hasta conciliación.
- Las compras de trigo cuestan 2 KC/u y las de hierro 15 KC/u en el piloto, con los mismos precios de venta. El reporte calcula volumen comprado y vendido, KC realizados y precio unitario derivado de las operaciones confirmadas. La cotización de prueba parte de ese precio base y varía ±0,05 % del base por unidad de compra neta, con límites de 0,5 a 10 KC para trigo y de 5 a 60 KC para hierro.
- La cotización de prueba queda en el reporte. Para habilitar el piloto en un mundo con usuarios, validar la conciliación y el flujo con el servidor real. Banco/SQLite puede alimentar cuentas locales; el saldo de cuentas vinculadas se lee de MariaDB.

## Ejecución y aceptación

Crear la migración de MariaDB, el servicio de operaciones de CrystalCore y la lectura agregada del backend. Verificar saldo insuficiente, concurrencia, guardados de perfil, confirmación repetida, reversión y el aislamiento de operaciones pendientes. Validar que el reporte cuente solo operaciones confirmadas y que las cotizaciones calculadas respeten los límites.

La [migración del mercado](../../../database/minecraft/migrations/20261215_market_trades.sql) se aplica a la misma base que usa el plugin. La prueba de concurrencia usa una base desechable con `linked_accounts` y la migración aplicada. Maven la ejecuta con `-Dtest=MarketTradeLedgerIT` y las variables `CT_MARKET_TEST_JDBC`, `CT_MARKET_TEST_USER` y `CT_MARKET_TEST_PASSWORD`.

Las filas pendientes se consultan por `status = 'pending'` y `created_at`. El staff coteja primero el inventario guardado, la cuenta y los registros del servidor. Si la evidencia es insuficiente, conserva el estado pendiente. El guardado de Minecraft y la transacción SQL tienen mecanismos independientes de persistencia.

La migración pasó en MySQL 8 aislado y en el esquema `crystaltides_dev` de MariaDB. En Paper 1.21.1 con esa MariaDB, un jugador temporal compró cuatro unidades de trigo y vendió tres. El saldo pasó de 100 a 98 KC y la compra de hierro por encima del saldo no se registró. Un crédito posterior de 17 KC se conservó tras guardar el perfil al desconectar. Las pruebas de integración confirmaron la concurrencia, los reintentos de liquidación y la reversión del débito. El mundo de Wings mantiene el piloto sin habilitar.
