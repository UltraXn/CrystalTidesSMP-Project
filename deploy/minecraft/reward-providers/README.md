# Persistencia de recompensas de Gacha

La API escribe una fila por premio con el UUID del jugador y un ID de entrega.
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
