# 01. Reporte operativo privado

El staff necesita una lectura única del estado de soporte, Minecraft y los eventos que recibió CrystalTides. Este reporte es determinista y se calcula a demanda.

## Contrato

- `GET /api/ai/ops-report` requiere sesión y rol de staff. Devuelve la respuesta estándar de la API con `Cache-Control: private, no-store`.
- La respuesta incluye `generatedAt`, una ventana UTC de 24 horas `[start, end)` y un objeto `sources`. Cada fuente informa `status`, `coverage`, `observedAt` y `value`.
- Tickets informa cuántos hay abiertos y cuántos requieren atención urgente. Minecraft informa la cantidad de jugadores devuelta por el ping configurado y su latencia. Son lecturas actuales.
- Bosses cuenta eventos `boss_fight_kill` recibidos en la ventana. Cero significa que la consulta se completó sin coincidencias. El mercado del spec 02 informa las operaciones confirmadas en esa misma ventana. Rendimiento queda marcado como `not_configured` hasta disponer de medición.
- Las fuentes se consultan en paralelo con un límite de tres segundos por fuente. Una fuente fallida queda como `unavailable`, con valor nulo. Una respuesta parcial conserva HTTP 200; el contrato admite `stale` para una futura fuente con lecturas históricas.
- El contrato expone conteos y agregados. Los registros, nombres, textos de tickets y errores internos quedan fuera de la respuesta.

## Ejecución y aceptación

Extraer el ping de `serverStatusRoutes.ts` y reutilizarlo en el servicio del reporte. Montar la ruta en `aiRoutes.ts` con la autorización existente. Verificar los códigos 401 y 403, la respuesta de staff, el encabezado privado, los límites UTC, el cero real y las respuestas parciales. Mantener el contrato del endpoint público de estado.

El piloto de la laptop respondió 401 para una solicitud anónima, 403 para un jugador y 200 para un moderador de Supabase local. Tickets, eventos de bosses y operaciones del mercado respondieron. El reporte dejó Minecraft como `unavailable` durante el arranque de Wings, y el ping volvió a responder cuando el servidor quedó listo. El endpoint quedó en el puerto privado 13001 de la API de desarrollo.
