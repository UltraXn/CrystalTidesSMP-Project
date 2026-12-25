# 03. Replays de bosses

CrystalCore guarda una línea de tiempo privada de encuentros para revisar cuándo entra el boss en la fase crítica y cómo termina la pelea. El piloto audiovisual usa un grabador del servidor y se valida por separado con el cliente de Minecraft.

## Contrato

- Cada encuentro tiene un UUID nuevo. Empieza con el primer golpe de un jugador a un boss reconocido y se cierra con muerte confirmada, 90 segundos de inactividad o apagado del módulo.
- Se conservan muestras de los 45 segundos previos a la primera llegada a 20 % de vida, y de los últimos 45 segundos del encuentro. Al expirar una pelea por inactividad, la ventana final termina en el último golpe. El registro conserva una muestra por cada 100 ms y preserva la que activa el marcador. Un golpe potencialmente letal se registra y la muerte real requiere el evento de muerte de Bukkit.
- El JSON v1 incluye el tipo de boss, horas UTC, duraciones, muestras de daño, marcador crítico y motivo de cierre. Los artefactos quedan en `plugins/CrystalCore/boss-replays` sin nombres, coordenadas ni trayectorias de jugadores. El plugin admite hasta 64 encuentros simultáneos, una cola de 32 escrituras y una retención de 7 días o 256 archivos.
- El evento agregado `boss_fight_kill` conserva su contrato actual. La grabación reproducible `.mcpr` requiere validar Neoplay para NeoForge 1.21.1 y su compatibilidad con AsyncYouer. Se prueba en una copia aislada con un Ignis, una cámara y el cliente con los mods correspondientes. La línea de tiempo JSON permite correlacionar el momento crítico por hora UTC.

## Ejecución y aceptación

Integrar una sesión probada con el listener de BossTelemetry. Verificar pregrabación, golpe letal directo, muerte confirmada, expiración, reinicio de encuentro y límites de memoria. Para habilitar la captura de video, reproducir el archivo en el cliente, verificar que la cámara vea los 45 segundos anteriores al momento crítico y comparar TPS y MSPT con una pelea sin el grabador.

Para la prueba audiovisual, preparar una arena de prueba en una copia aislada con Kotlin For Forge y Neoplay. El operador pone `replay encoding replay` y arma un área privada con `replay start chunks around <x> <z> radius <radio> in <dimension> named ignis-pilot` al menos 45 segundos antes del combate. Al terminar, ejecuta `replay stop chunks named ignis-pilot true`. El archivo se conserva en `recordings/chunks` y se puede revisar con `replay view chunks ignis-pilot <replay>`. [Comandos de Neoplay](https://github.com/M1oFeather/Neoplay#%E6%8C%87%E4%BB%A4)

En Paper 1.21.1, una muerte real de Wither generó el JSON privado y el marcador de golpe letal. En NeoForge 21.1.244, Neoplay 0.0.7 guardó un `.mcpr` de Ignis de 52,9 segundos, con la marca crítica a los 47,9 segundos. La copia aislada del AsyncYouer que usa Wings falló al cargar `neoplay.mixins.json:common.ServerLevelMixin#onSendParticles`. La reproducción visual y la comparación de TPS y MSPT en el entorno de Wings siguen pendientes de un grabador compatible.
