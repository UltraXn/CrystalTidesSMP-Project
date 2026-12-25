# Persistencia de recompensas de Gacha

## Entrega activa con CrystalCore b4381ce

Antes de actualizar la API, aplica `database/minecraft/migrations/20261218_gacha_roll_receipts.sql`
en la base MySQL del juego. Comprueba que `linked_accounts` y `web_pending_commands`
usen InnoDB y que la firma y los comandos permitidos del bridge coincidan con la API.

La API guarda el recibo de la tirada, el cambio de saldo y los comandos en
`web_pending_commands` dentro de una sola transacción. Repetir la misma solicitud
recupera el recibo sin volver a cobrar ni encolar. La confirmación de MySQL
acredita que se encoló el premio. El bridge actual no confirma la recepción
en el inventario del jugador. Antes del despliegue, prueba moneda, objetos y XP
en una instancia de juego aislada con un jugador conectado.

## Propuesta de entrega persistente con proveedores modificados

Los parches que siguen requieren un consumidor compatible en CrystalCore y un cambio
coordinado de la API. La versión actual no utiliza `gacha_reward_delivery`.
Evita activar las dos colas para una misma tirada.

En esta propuesta, la API escribe una fila por premio con el UUID del jugador y un ID de entrega.
CrystalCore valida la firma con el mismo secreto del bridge y conserva la fila
hasta que el proveedor confirma el guardado. Un reintento con el mismo ID
recupera el recibo del proveedor antes de aplicar el efecto.

- [EssentialsX 2.21.1](https://github.com/EssentialsX/Essentials/tree/3d28d827093e8c6ebaabece3adaa4cc2747753dc) sigue gestionando el saldo que expone a Vault. El parche guarda el cambio de saldo y el recibo en el mismo archivo de usuario mediante un reemplazo atómico. Si EssentialsX delega la economía a otro proveedor, la entrega queda pendiente.
- [Youer 1.21.1](https://github.com/MohistMC/Youer/tree/9d3b76e70ea20f36a210e773c831453556b02df6) guarda el inventario o la XP y el recibo dentro del mismo archivo de jugador. El parche conserva los recibos también en los guardados habituales. Para ítems y XP, el jugador debe estar disponible en el servidor. Si el inventario no tiene espacio para todo el premio, la fila sigue pendiente.

Aplica cada `.patch` en su checkout de origen con `git apply`. Compila EssentialsX
con `gradlew :EssentialsX:shadowJar` y Youer con `gradlew setup youerJar` usando
Java 21. Ejecuta la migración `20261218_gacha_reward_delivery.sql` en la base
MySQL de Minecraft antes de desplegar CrystalCore y la API. El flujo supone un
servidor autoritativo por almacenamiento de jugador y que las partidas y los
recibos se restauran juntos al recuperar copias de seguridad. Los comandos de
Gacha encolados antes de la migración conservan el formato antiguo. Una fila
antigua marcada como ejecutada no permite determinar si se aplicó el premio.

`pnpm test:formal` comprueba la caída antes del guardado y después del guardado
antes de confirmar la cola. El modelo supone que el proveedor vuelve a estar
disponible y que el jugador puede recibir el premio. Para la prueba de proceso,
bloquea la actualización de `delivered_at` en MySQL, espera los tres recibos
guardados y detén la instancia aislada de forma abrupta. Al volver a arrancar
con la confirmación habilitada, las tres filas deben confirmarse con las mismas
cantidades de moneda, ítems y XP que había antes del reinicio.
