# Modelos formales de CrystalTides

`pnpm test:formal` comprueba las propiedades que se cumplen en los modelos.
`pnpm test:formal:audit` ejecuta además los casos con contraejemplo y muestra
sus trazas. El comando de auditoría termina con éxito cuando cada comprobación
produce el resultado declarado en `check.mjs`.

| Modelo                  | Alcance                                                                      | Resultado                                                                                                                                                                                                                         |
| ----------------------- | ---------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GachaRewardDelivery`   | Un comando y un reinicio entre el marcado y el envío.                        | El marcado previo protege una sola fila contra duplicados. Marcar después del envío permite un segundo abono tras reiniciar.                                                                                                      |
| `GachaRollRetry`        | Una tirada de pago y un reintento con el mismo ID.                           | Se conserva un cobro y una fila por premio. El modelo histórico conserva el contraejemplo de la cola por comandos.                                                                                                                |
| `GachaProviderDelivery` | Una entrega de moneda, una de ítems y una de XP, con hasta dos caídas.       | Con un recibo atómico en cada proveedor, la cola confirma cada premio con un único abono.                                                                                                                                         |
| `GachaBenefit`          | Una ventana de tirada gratis y dos intentos.                                 | Caer tras reservar puede perder el beneficio. Dos variantes muestran el efecto de compensar un `COMMIT` incierto y de permitir tiradas sin registrar el reclamo. El desbloqueo de evento se consume junto con el recibo de MySQL. |
| `PollVoting`            | Dos usuarios, dos opciones, un reemplazo de opciones y cierre o vencimiento. | Con la migración de integridad, el modelo conserva un voto por usuario, referencias válidas y recuentos correctos. El cierre se aplica en el punto de aceptación del voto.                                                        |
| `KofiAlert`             | Una donación pública y un reenvío con el mismo `message_id`.                 | Se guarda una sola donación y se permite como máximo un envío de alerta. Perder ese envío después de insertar puede dejar la donación registrada sin alerta aunque Ko-fi reintente.                                               |

El verificador explora los estados de estos modelos finitos. Las reglas de
transacción, unicidad y bloqueo se representan como transiciones. La ejecución
usa archivos locales y prescinde de servicios y datos de producción.
