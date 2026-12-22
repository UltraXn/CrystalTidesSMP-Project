# CrystalTides SMP · Plan de implementación del frontend, la API y el panel administrativo

> **Para Codex, T3 Code y Claude Code** — Leer el [flujo de agentes](#orquestacion) antes de iniciar. Usar `superpowers:executing-plans` por tarea o `superpowers:subagent-driven-development` al delegar en sesiones aisladas. Marcar cada casilla con evidencia del resultado.

**Objetivo** — Entregar una web que muestre datos verificables, una API con contratos comprobables y un panel que solo cargue tras validar sesión, permisos y segundo factor.

**Arquitectura** — Express resuelve la identidad, los permisos y el alcance de cada operación. Los esquemas compartidos alimentan OpenAPI y el cliente HTTP. React consulta los permisos efectivos y usa TanStack Query para aislar los datos de cada sesión.

**Tecnologías** — React 19, Vite, TypeScript, TanStack Query, i18next, Express 5, Supabase, PostgreSQL, Zod, OpenAPI, Vitest, Supertest y Playwright.

**Especificación** — [Objetivos y criterios de aceptación](#objetivos), [contrato HTTP](#contrato) y [matriz propuesta](#matriz) incluidos en este documento. Leer también [CLAUDE.md](../../../CLAUDE.md), [el plan web anterior](../../roadmap/TODO.md) y [el registro de OCI](../../operations/oci-cutover-2026-12-19.md).

**Sesión prevista** — Lunes 21 de diciembre de 2026, Chile. Revisión del 20 de diciembre sobre [develop en bb0f12f](https://github.com/UltraXn/CrystalTidesSMP-Project/tree/bb0f12f438609d0d93c66c3305621ed9a6d5f75b). El estado de producción y las decisiones de permisos requieren confirmación. Las tareas están pendientes.

## Restricciones globales

- Trabajar en ramas de implementación separadas a partir de la base actualizada. Reservar la rama de este documento para planificación. Respetar cambios locales y las instrucciones de `AGENTS.md` y `CLAUDE.md`.
- En CrystalTides buscar con `tgrep` y colocar siempre `--` antes del patrón. Usar `pnpm@10.29.3` según la revisión de referencia. Compilar `@crystaltides/shared` antes de probar los consumidores.
- Mantener TypeScript estricto, sin `any`, React con SWC y complejidad cognitiva máxima de 15 por función.
- Cada cambio de interfaz incluye las mismas claves e interpolaciones en `apps/web-client/src/locales/es/global.json` y `apps/web-client/src/locales/en/global.json`. Incluir mensajes de error, etiquetas accesibles, ayudas y estados vacíos.
- Probar con datos sintéticos y dependencias aisladas. No incluir credenciales, sesiones o datos privados en el código, capturas, registros o informes. Conservar secretos en Vault.
- Separar cambios del monorepo y de sus submódulos. No ejecutar migraciones, integrar PR ni publicar en producción por el mero hecho de abrir este plan.

## Cinco casos que deben revisarse con especial atención

1. La sesión de A recibe un identificador de B en la consulta de racha. Solo puede obtener datos de A. Véase 01A.
2. Un premio de valor cero y dos reclamos concurrentes deben conservar el importe y producir una sola entrega. Véase 01B.
3. Un moderador pierde su rol con la sesión abierta. La siguiente operación privada se deniega incluso dentro de los 60 segundos de caché. Véase 03.
4. Una recarga o cambio de cuenta durante el segundo factor debe ocultar el panel y descartar respuestas privadas tardías. Véanse 04 y 05.
5. Una respuesta vacía, un fallo de red y una métrica de valor cero representan tres estados distintos. Véanse 06 y 07.

---

<a id="objetivos"></a>

## Objetivos y criterios de aceptación

| Orden | Entregable | Evidencia para cerrar |
| --- | --- | --- |
| P0 · 00, 01A | Verificar las PR, el despliegue y la privacidad de la racha | SHA de cada revisión, estado de CI, evidencia de OCI o bloqueo documentado y pruebas 401/200 por titular |
| P0 · 01B | Corregir la entrega de recompensas | Pruebas de cero, tipo de premio, concurrencia y recuperación tras interrupción |
| P1 · 02 | Formalizar el contrato | Validación Zod de respuestas reales, documento OpenAPI y comprobación de compatibilidad |
| P1 · 03–05 | Autorizar operaciones y proteger el panel | Matriz revisada, pruebas de acceso directo a la API y navegación sin datos antes del 2FA |
| P2 · 06–08 | Sustituir valores ficticios y completar traducciones | Pantallas con datos, vacío, error y reintento comprobados en español e inglés |
| Transversal · 09–10 | Verificar seguridad y preparar publicación | CI verde sobre el SHA candidato, registro de cambios, métricas y reversión probada |

**Secuencia de ejecución** — 00 → 01A → 01B → 02. Tras 02 avanzar en 03 y 05. Integrar 04 con ambas, luego 06 y 07. Aplicar 08 y 09 durante cada entrega y consolidar los resultados en 10. La nueva ruta de acceso se documenta en 02 y se activa junto con sus pruebas en 04.

**Lectura desde otra rama** — Para mantener el plan a mano sin cambiar la rama de trabajo, ejecutar desde la raíz del repositorio lo siguiente.

```powershell
git fetch origin docs/plan-web-api-rbac-2026-12-21
git show origin/docs/plan-web-api-rbac-2026-12-21:docs/superpowers/plans/2026-12-21-frontend-api-rbac.md
```

**Resultado mínimo de la primera sesión** — Completar 00 y preparar 01A con pruebas y revisión. Si falta acceso a OCI, registrar esa dependencia y avanzar en las pruebas aisladas. No declarar resuelta la privacidad en producción a partir de una integración en GitHub.

### Inicio de la sesión para Codex

> Actúa como orquestador de CrystalTides. Lee este plan y las reglas del monorepo. Confirma si tienes acceso a los hilos de T3 Code. Si puedes dirigirlos, asigna la ficha de 01A a Claude Opus 5.6 una vez fijada la base. En caso contrario, entrega la ficha para su ejecución en Claude Code. Trabaja primero en 00 y 01A. Comprueba las ramas y los cambios locales, contrasta las PR con la versión desplegada y reproduce el comportamiento con pruebas aisladas. Reutiliza el trabajo de las PR abiertas. Presenta los archivos modificados, los resultados y el siguiente bloqueo antes de continuar con la economía o los permisos.

<a id="orquestacion"></a>

## Flujo de agentes para CrystalTides

**Reparto de trabajo** — Codex coordina. Claude Opus 5.6 implementa en Claude Code y se encarga de las pruebas, la traducción y las correcciones. Una sesión nueva de Codex revisa cada cambio. T3 Code organiza las sesiones. El responsable de CrystalTides decide los permisos de negocio, la integración y las publicaciones. La primera entrega es la privacidad de las rachas.

| Función | Sesión | Resultado y límite |
| --- | --- | --- |
| Orquestación | `CT-00 · Codex` | Lee el plan y las PR, fija el criterio de aceptación, reparte tareas y mantiene el registro. Evita modificar el código que luego tendrá que evaluar. |
| Implementación | `CT-01A · Claude Opus 5.6` | Posee la rama de la tarea. Reproduce el problema, añade pruebas, implementa el cambio y entrega un commit local con evidencia. |
| Revisión independiente | `CT-01A-R · Codex` | Contexto nuevo. Examina el diff, consulta los consumidores y repite pruebas sobre el SHA candidato. Devuelve hallazgos sin editar la rama. |
| Decisión de producto | Responsable de CrystalTides | Resuelve cambios de alcance, privilegios, reglas de premios y decisiones de publicación. Recibe un resumen de riesgos y evidencias. |

Cada tarea tiene una sola implementación. Si se delegan subtareas de código, pruebas o i18n, usar también Claude Opus 5.6 y asignar archivos distintos a cada sesión.

### Cómo conectar la coordinación con T3 Code

**Conexión directa** — Si la instalación ofrece MCP para agentes externos, abrir `Ctrl+K` en T3 Code y buscar `Use T3 Code in another app (MCP)`. Para ChatGPT en la nube la documentación requiere T3 Connect. Verificar la cuenta, el entorno, el repositorio y los modelos visibles. Empezar con lectura. Para abrir y enviar tareas a sesiones desde fuera, habilitar el modo supervisado si está autorizado. Confirmar con una prueba de solo lectura que la sesión devuelve la rama y el SHA correctos.

**Sin conexión directa** — Abrir la sesión coordinadora de Codex dentro de T3 Code o trasladar la ficha de tarea desde este chat a Claude Code. Devolver el informe, el diff y la evidencia al coordinador. Un commit local sin publicar solo es accesible a las sesiones con acceso al mismo Git. Si la revisión ocurre fuera de ese equipo, adjuntar el parche saneado o referenciar una rama ya autorizada. No declarar una tarea enviada o una prueba ejecutada basándose únicamente en el plan.

**Modelo de implementación** — Seleccionar Claude Opus 5.6 en las sesiones de Claude Code. El identificador de Anthropic es `claude-opus-5-6`. Confirmar el modelo efectivo antes de editar y anotarlo en el informe de entrega. Si el proveedor no ofrece esa versión, avisar al coordinador antes de sustituirla.

Referencias de configuración — [Agentes externos de T3 Code](https://github.com/pingdotgg/t3code/blob/main/docs/user/outside-agents.md) · [Modelos de Anthropic](https://platform.claude.com/docs/en/models/overview) · [Configuración de Claude Code](https://code.claude.com/docs/en/model-config)

### Ciclo de una entrega

```mermaid
flowchart TD
    A["Codex fija alcance y prueba"] --> B{"¿Ya existe una PR?"}
    B -->|Sí| C["Reproducir y revisar su cambio"]
    B -->|No| D["Implementar en rama aislada"]
    C --> E{"¿Falta trabajo?"}
    E -->|Sí| D
    E -->|No| F["Revisión independiente del SHA"]
    D --> F
    F --> G{"¿Queda algún bloqueo?"}
    G -->|Código o prueba| D
    G -->|Decisión de producto| H["Consultar al responsable"]
    H --> A
    G -->|Ninguno| I["Codex contrasta pruebas y CI"]
    I --> J{"¿Evidencia del mismo SHA?"}
    J -->|Sí| K["Listo para decisión humana"]
    J -->|No| L["Repetir verificación pendiente"]
    L --> I
```

1. **Preparar.** Codex fija tarea, base, archivos permitidos, contratos y casos de aceptación antes de entregar el trabajo. Registra un único responsable de escritura por archivo. Para 00 basta una revisión de lectura.
2. **Implementar.** Si una prueba ya pasa, localizar la corrección y evitar reescribirla. Si falla, registrar el fallo, cambiar lo mínimo y repetirla. Si se necesita otro archivo compartido, coordinar el cambio de alcance antes de editar.
3. **Revisar.** Entregar al revisor la ficha original, el SHA base, el candidato y las instrucciones de prueba. Pedirle que emita primero su propio diagnóstico y luego lo contraste con el informe del autor. Un hilo nuevo evita arrastrar las conclusiones de implementación.
4. **Resolver.** El autor corrige cada hallazgo reproducible o aporta una prueba que lo descarte. Un SHA nuevo requiere revisar la diferencia y repetir los controles afectados. Tras dos rondas sin avance, Codex reduce el caso y separa la decisión técnica de cualquier decisión de producto.
5. **Cerrar.** Codex verifica los requisitos contra el diff y los resultados. Distinguir `revisado localmente`, `CI pendiente`, `listo para integrar`, `integrado` y `verificado en producción`. Si falta acceso a OCI, la última comprobación permanece pendiente. Solo la sesión coordinadora actualiza el seguimiento en la rama de documentación.

**Hallazgos que impiden el cierre** — Acceso indebido, pérdida o duplicación de premios, incompatibilidad sin migración, contrato incumplido, regresión funcional, pérdida de paridad ES/EN o comprobación obligatoria fallida. Las preferencias de estilo se anotan aparte. Si el revisor no pudo ejecutar pruebas, debe indicarlo.

### Qué tareas pueden avanzar juntas

| Etapa | Asignación inicial | Condición |
| --- | --- | --- |
| 00 y 01A | Codex contrasta #37–#39 y el estado del despliegue. Claude Opus 5.6 revisa la base de #38 y prepara solo lo pendiente. | Una única rama de escritura para la racha. Separar la corrección de privacidad de los cambios económicos. |
| 01B y 02 | Claude Opus 5.6 implementa por orden. Codex contrasta los efectos y el contrato con consumidores reales. | Resolver la semántica de premios antes de fijar sus respuestas. |
| 03 y 05 | Claude Opus 5.6 implementa ambas tareas en secuencia o en dos sesiones con árboles de trabajo aislados tras cerrar 02. | Congelar antes los tipos compartidos. 03 posee políticas del servidor y 05 el transporte del cliente. |
| 04 y 06 | Claude Opus 5.6 implementa y Codex revisa con contexto nuevo. | 04 consume 03 y 05. 06 espera una entrada administrativa funcional. |
| 07 y 08 | Claude Opus 5.6 migra una pantalla por vez, con pruebas y traducciones. Codex revisa cada entrega. | Un solo responsable de escritura para ambos catálogos de traducción por tanda. |
| 09 y 10 | Claude Opus 5.6 implementa las correcciones y ejecuta las pruebas. Codex consolida evidencias y el responsable decide la publicación. | Las comprobaciones transversales acompañan cada PR. El paso 10 exige el SHA exacto de la entrega. |

### Primera ficha para el implementador

```text
Tarea 01A · Privacidad de la racha. Actúa como implementador en Claude Code con Claude Opus 5.6.
Lee AGENTS.md, CLAUDE.md y las secciones 00 y 01A. Identifica la base real y el
último SHA de #38. Si ya está integrada, revisa develop. Reutiliza las pruebas existentes.
Trabaja solo en los archivos de 01A. Si el cambio de privacidad ya está resuelto,
demuéstralo y separa el ajuste pendiente de la vista previa.
Comprueba invitado, sesión A con UUID B, sesión caducada, cuenta de servicio,
fallo de persistencia y demostración sin solicitudes privadas ni canjes.
No cambies la economía, la matriz de roles, la base de producción ni otras PR.
Devuelve base, SHA candidato, archivos, pruebas antes y después, resultados
y riesgos pendientes. No integres ni despliegues.
```

### Instrucción para el revisor independiente

```text
Revisa en modo de lectura el cambio entre la base y el candidato de la ficha.
Comprueba primero el comportamiento esperado y los consumidores afectados.
Repite las pruebas disponibles e identifica qué requisito carece de evidencia.
Entrega por hallazgo gravedad, archivo y línea, comportamiento observado,
resultado esperado y prueba que lo reproduce. Separa bloqueos de sugerencias.
Si no hay hallazgos, declara el alcance probado y lo que no pudiste verificar.
No modifiques la rama ni apruebes un SHA distinto del que revisaste.
```

### Informe de entrega al coordinador

```text
Tarea y estado | Hilo, proveedor y modelo efectivo | Responsable
Rama | SHA base | SHA candidato | Archivos afectados
Criterio de aceptación → prueba → resultado y comando
Revisión independiente → bloqueos → corrección y nuevo SHA
CI del candidato | Verificación pendiente | Decisión necesaria | Próxima acción
```

### Preparación desde la raíz del monorepo

```powershell
git status --short --branch
git remote -v
git fetch origin develop
git rev-parse origin/develop
git log -1 --oneline
pnpm --version
pnpm --filter @crystaltides/shared build
tgrep -F -- "resolveStreakUserId" apps/web-server
tgrep -- "STAFF_ROLES|ADMIN_ROLES|SUPER_ADMIN_ROLES" apps packages/shared
```

Si faltan dependencias, ejecutar `pnpm install --frozen-lockfile` antes de compilar. Una búsqueda sin resultados puede indicar que una corrección ya está integrada. Verificar el comportamiento con las pruebas antes de duplicar cambios.

### Mapa de archivos

Las rutas de cada tarea son relativas a la raíz. Para abreviar se usan los siguientes directorios.

| Prefijo | Directorio | Responsabilidad |
| --- | --- | --- |
| `C/` | `apps/web-client/src/` | Vistas, navegación, consultas e idiomas |
| `S/` | `apps/web-server/` | Rutas, políticas, controladores y pruebas HTTP |
| `Z/` | `packages/shared/src/` | Contratos, tipos y nombres de permisos compartidos |
| `DB/` | `database/web-server/migrations/` | Compatibilidad del esquema y persistencia |
| `E/` | `apps/web-client/e2e/` | Navegación y pruebas de extremo a extremo |

**Ciclo por tarea** — Escribir la prueba del comportamiento esperado, ejecutar el comando indicado y registrar el fallo pertinente. Si ya pasa, verificar qué revisión lo resolvió. Implementar el cambio mínimo, repetir la prueba y revisar `git diff --check` y el diff de los archivos tocados. Hacer un commit acotado en la rama de trabajo, con el mensaje sugerido. Repetir la compilación de shared cuando cambie un esquema.

## 00 · Establecer el estado real antes de modificar código

| PR | Estado observado el 20 de diciembre | Acción para la sesión |
| --- | --- | --- |
| [#38](https://github.com/UltraXn/CrystalTidesSMP-Project/pull/38) · `4668d0c` | Abierta hacia develop. Protege la lectura de racha. Fallaron Playwright y dos análisis de seguridad. | Priorizar el cambio de privacidad. Confirmar las pruebas sobre la base actualizada. |
| [#37](https://github.com/UltraXn/CrystalTidesSMP-Project/pull/37) · `3db988f` | Abierta hacia develop. La descripción registra SQL aplicado en producción el 20 de diciembre a las 18:11 UTC. Fallaron los análisis de imagen del cliente y Trivy del repositorio. | Conciliar el historial real antes de cualquier acción sobre la base. |
| [#39](https://github.com/UltraXn/CrystalTidesSMP-Project/pull/39) · `bb0f12f` | Integrada en develop. Corrige los controles anteriores y el fallo de carga del calendario de administración. | Usar como referencia y repetir CI en cada rama. El éxito de #39 solo certifica su propia revisión. |
| [#36](https://github.com/UltraXn/CrystalTidesSMP-Project/pull/36) | Cerrada sin integrar develop en main. | Evitar publicar la divergencia completa para enviar una corrección aislada. |

- [x] Consultar los últimos commits, revisiones y controles de las cuatro PR. Si está disponible GitHub CLI, usar `gh pr view 38 --json state,baseRefName,headRefOid,mergeable,statusCheckRollup` y repetir para 37, 39 y 36.
- [x] Comparar `docs/operations/oci-cutover-2026-12-19.md` y `.github/workflows/deploy-oci.yml`. El registro cita una construcción manual desde develop en `a37648771e99`. El flujo revisado exige main y habilitación explícita.
- [x] Registrar en modo de lectura el digest y SHA de las imágenes web y API activas, y la versión de la migración. Si no hay evidencia, escribir «sin verificar» y mantener abierta la comprobación.
- [x] Contrastar `DB/20261017_user_daily_streaks_unique_user.sql` y `DB/20261220_roadmap_streak_tables.sql` de #37 con el historial. Verificar instalación limpia, actualización y segunda ejecución en una base desechable con los roles y esquema de Supabase.
- [x] Confirmar las cuatro tablas, las claves por día y usuario, las claves compuestas de títulos y logros, RLS y permisos efectivos para `anon` y `authenticated`. No repetir SQL en producción porque la PR siga abierta.

**Salida** — Dejar el resultado y los identificadores de las revisiones en el registro de sesión al final del plan.

## 01A · Privacidad de la racha y separación de la demostración

**Rama** — Revisar primero `fix/roadmap-streak-require-auth` de #38. Usar `fix/roadmap-stabilization` solo para el trabajo complementario.

**Archivos** — `S/routes/roadmapRoutes.ts`, `S/controllers/roadmapController.ts`, `C/components/Launcher/RewardsPage.tsx`. Pruebas existentes en `S/__tests__/routes/roadmapRoutes.test.ts` y `C/__tests__/components/Launcher/RewardsPage.test.tsx`.

**Contrato** — `GET /api/roadmap/config` es público. `GET /api/roadmap/streak` obtiene el titular de la sesión humana validada. `POST /api/roadmap/claim` también exige sesión propia.

- [ ] Conservar las dos pruebas de #38. Sin sesión y con un UUID en la consulta, esperar 401 y ausencia de `data`. Con sesión A y UUID B, esperar 200 y únicamente la racha A. Añadir identidad de servicio y sesión caducada.
- [ ] Revisar el caso de fallo de lectura. Una fila ausente permite estado inicial. Una consulta fallida debe producir un error seguro y evitar `canClaim: true`.
- [ ] Corregir la demostración, que usa `mockLauncherState`, URLs fijas y valores iniciales reclamables. Conservar el calendario público, deshabilitar el canje y evitar solicitudes privadas en la vista previa. Comprobar si sigue montada en la aplicación antes de introducir un flujo nuevo.
- [ ] Ajustar la prueba de #38 que espera una racha ficticia tras un 401. Comprobar que el calendario se conserva y que ningún clic emite un POST en la demostración. En la vista autenticada, eliminar el identificador de consulta y consumir la sesión web.
- [ ] Ejecutar las dos pruebas antes y después del cambio.

```powershell
pnpm --filter @crystaltides/server test __tests__/routes/roadmapRoutes.test.ts
pnpm --filter @crystaltides/client test src/__tests__/components/Launcher/RewardsPage.test.tsx
```

**Cierre** — Pruebas verdes, revisión de CI en la nueva base y cambio de privacidad separable del rediseño del cliente. Commit sugerido `fix(roadmap): isolate personal streaks from launcher previews`.

## 01B · Integridad de recompensas

**Archivos** — `S/controllers/roadmapController.ts`, `S/services/gachaBalanceService.ts`, `Z/schemas/roadmap.ts`, `S/__tests__/routes/roadmapRoutes.test.ts`. Si la persistencia lo requiere, añadir una nueva migración versionada en `DB/`.

### 01B · Reglas de entrega aprobadas el 21 de diciembre de 2026

Aplicar estas reglas al calendario predeterminado. Los títulos visibles se traducen y nunca determinan el tipo de premio ni su nivel. El valor cero sigue siendo válido. Las configuraciones no compatibles se rechazan antes de consumir la racha.

| Días del ciclo | Nivel | Fichas por día | Total por ciclo |
| --- | --- | --- | --- |
| 3 y 6 | Bronce (`bronze`) | 1 | 2 |
| 10 y 13 | Plata (`silver`) | 1 | 2 |
| 17 y 20 | Oro (`gold`) | 1 | 2 |
| 24 y 27 | Iridium (`iridium`) | 1 | 2 |
| 29 | Iridium (`iridium`) | 2 | 2 |

- Diez giros por ciclo. Las fichas se acumulan por usuario web y nivel, incluso si aún no ha vinculado Minecraft. Solo se gastan con una vinculación válida del titular. No se transfieren a otro usuario al cambiar el vínculo. No multiplicar fichas ni añadir monedas, desbloqueos de evento u objetos al concederlas. Conservar el giro gratuito periódico y su plazo independiente.
- Los 40.022.200 KC son la suma de precios del catálogo de `bb0f12f` si se compraran los diez giros. Nunca se abonan como saldo por la racha.
- Al completar cada ciclo de 30 días se avanza un nivel, hasta seis. Conceder el logro y título correspondientes una sola vez por usuario y nivel. Al alcanzar Iridium se añade una sola vez la insignia Leyenda de CrystalTides (`legend_of_crystaltides`). No basta un indicador de premio especial en un día intermedio para avanzar de nivel.
- Para el día 30, aplicar una sola vez el multiplicador de la configuración inicial, 2.500 × 50 = 125.000 KC, y sumar el 15 % por nivel **recién alcanzado**. Calcular con porcentajes enteros para evitar la pérdida de una moneda por redondeo binario. El tope es 90 %. En ciclos posteriores se mantiene el nivel seis y se paga el importe correspondiente una vez por ciclo.

| Ciclo | Logro y título de prestigio | Bono de KC | Pago del día 30 |
| --- | --- | --- | --- |
| 1 | Bronce | 15 % | 143.750 KC |
| 2 | Plata | 30 % | 162.500 KC |
| 3 | Oro | 45 % | 181.250 KC |
| 4 | Diamante | 60 % | 200.000 KC |
| 5 | Esmeralda | 75 % | 218.750 KC |
| 6 en adelante | Iridium Mítico | 90 % | 237.500 KC |

**Persistencia autorizada en local** — Preparar y probar en bases desechables los registros de entrega en PostgreSQL y MySQL, sin cambiar la fuente de saldo. La cuenta vinculada usa MySQL y la no vinculada usa PostgreSQL. Un error de consulta no demuestra la ausencia de vínculo. Un mismo reclamo conserva identidad, destino, efectos y resultado durante un reintento, incluso si se pierde la respuesta de confirmación. La migración de #37 sigue siendo un requisito de esquema independiente. Ninguna operación en producción está autorizada.

**Separación de archivos** — Las migraciones locales y pruebas aisladas de ambos motores pueden prepararse en paralelo a 01A porque no cambian la API ni la interfaz. La conexión a rutas y servicios espera al candidato de 01A y al contrato de persistencia revisado. El canje de fichas necesita también el servicio de giros y sus pruebas. Mantener el control sobre duplicados del recibo de giro, la cola de entrega y las autorizaciones de eventos.

- [ ] Añadir `zeroRewardDoesNotCreditCoins` con `reward_value = 0`. Esperar saldo sin incremento. El cálculo actual usa `reward_value || 50`. Conservar el cero válido.
- [ ] Añadir `rewardTypeMatchesDelivery` para `killucoins`, `gacha_spin` y `achievement`. Comprobar efectos y respuesta. Si un mecanismo de entrega no existe, rechazar esa configuración explícitamente antes de consumir la racha.
- [ ] Resolver la discrepancia del `id` opcional en Zod y la tabla de #37, cuya clave es `day`. Aceptar el campo heredado en la entrada compatible y construir las filas persistidas solo con columnas válidas. Verificar que un día repetido se rechaza.
- [ ] Mantener las pruebas concurrentes de primer reclamo y reclamo posterior. Añadir `retryAfterInterruptedCredit` con interrupción tras registrar la racha. Esperar una sola entrega total tras recuperación.
- [ ] Comprobar si registro y abono comparten una transacción viable. Si es así, usar una operación atómica. Si el abono es externo, persistir el identificador del reclamo, el estado y el resultado de la entrega para reintentos idempotentes. Auditar errores al otorgar títulos y logros.
- [ ] Repetir la prueba de rutas de 01A y `pnpm --filter @crystaltides/server test __tests__/gachaBalanceService.test.ts`. Verificar concurrencia también en la base aislada antes de publicar.

**Cierre** — Cero conserva su valor, cada tipo entrega lo prometido y el reintento no duplica el premio. Commit sugerido `fix(roadmap): preserve reward types and recover interrupted claims`.

<a id="contrato"></a>

## 02 · Contrato HTTP verificable

**Rama** — `feat/api-contract-core`. Iniciar con acceso, usuarios y recompensas. En la revisión se contaron 37 archivos de rutas, 162 declaraciones HTTP y 12 archivos con anotaciones Swagger u OpenAPI. Son cifras de inventario. Medir la cobertura real por par método/ruta.

**Archivos** — Extender `Z/schemas/contracts.ts` y `Z/schemas/index.ts`. Crear `Z/schemas/adminAccess.ts` y `S/config/apiOperations.ts`. Ajustar `S/config/swagger.ts`, `S/utils/responseHandler.ts`, `S/utils/roleUtils.ts`, `S/__tests__/routes/contractSymmetry.test.ts` y `docs/api/API_REFERENCE.md`.

**Interfaz propuesta** — Inferir los tipos desde Zod. Mantener la compatibilidad con los formatos existentes mediante adaptadores por operación mientras se migran los consumidores.

```typescript
type ApiMeta = { requestId: string, page?: number, limit?: number, total?: number, totalPages?: number }
type ApiResult<T> =
  | { success: true, data: T, meta: ApiMeta, message?: string }
  | { success: false, error: { code: string, message: string, details?: unknown }, meta: ApiMeta }

type AdminAccess = {
  role: UserRole
  permissions: Permission[]
  mfaVerified: true
  expiresAt: string
}
```

`UserRole` proviene de `Z/schemas/user.ts`. Crear `Z/permissions.ts` y definir `Permission` con los valores de la matriz siguiente. `expiresAt` se expresa como fecha y hora ISO 8601 UTC. El identificador de solicitud debe permitir correlacionar errores sin revelar credenciales.

| Operación | Política objetivo | Comprobación observable |
| --- | --- | --- |
| `GET /api/admin/access`, nueva | Humano, `panel.access` y 2FA | 200 con `AdminAccess` o 401/403 sin datos privados. Respuesta con `Cache-Control: no-store`. |
| `POST /api/auth/2fa/verify` | Sesión humana y límite de intentos | Cookie administrativa válida y nueva consulta de acceso |
| `GET /api/users` | `users.read` y 2FA | Campos mínimos y paginación |
| `PATCH /api/users/{id}/role` | `roles.assign`, jerarquía y 2FA | Rol resultante, registro de auditoría e invalidación inmediata |
| `GET /api/roadmap/config` | Pública | Días válidos y origen explícito de la configuración inicial |
| `GET /api/roadmap/streak` | Titular autenticado | 200 con su racha, 401 sin sesión o error seguro de persistencia |
| `POST /api/roadmap/claim` | Titular autenticado | Resultado persistido y reintento sin doble abono |
| `PUT /api/roadmap/admin/config` | `rewards.manage` y 2FA | Días únicos y valores admitidos por SQL |
| `PUT /api/settings/{key}` | `settings.write` y permiso específico de la clave | Cambio validado y auditado |
| `POST /api/admin/upload-mod` | `mods.upload` y 2FA | Autorizar antes de procesar el archivo |

**Errores** — 400 para entrada inválida, 401 para sesión ausente o caducada, 403 para `INSUFFICIENT_PERMISSIONS`, `2FA_ENROLLMENT_REQUIRED` o `2FA_REQUIRED`, 404 para ausencia, 409 para conflicto, 429 para exceso de solicitudes, 500 o 503 para fallos internos o dependencias. Traducir por código. Conservar el detalle interno de 5xx en el registro protegido.

- [ ] Ampliar `contractSymmetry.test.ts` con una respuesta real de éxito y otra de denegación por operación migrada. Validar cada cuerpo con el esquema del estado devuelto. Capturar la respuesta actual de `checkRole` y el formato de `sendError`.
- [ ] Registrar método, ruta montada, parámetros, esquemas de entrada y salida, autenticación, permiso y alcance. Publicar en OpenAPI 3.1 el mismo registro. Marcar las rutas públicas de forma explícita y documentar cómo se combinan sesión y cookie de 2FA.
- [ ] Corregir la referencia que sitúa los usuarios bajo `/api/admin/users`. Express monta `/api/users`. Reservar la ruta nueva de acceso para 04 y comprobarla al implementarla.
- [ ] Añadir `S/__tests__/routes/openapiCoverage.test.ts`. Comprobar que cada operación migrada está montada y documentada, y que el documento tiene esquemas y estados válidos. En `.github/workflows/ci-web.yml` comparar el contrato generado con su versión base y señalar cambios incompatibles.
- [ ] Ejecutar `pnpm --filter @crystaltides/shared build` y `pnpm --filter @crystaltides/server test contractSymmetry openapiCoverage`. Esperar que ambas suites pasen y que una ruta migrada ausente haga fallar la prueba.

**Cierre** — Contrato, respuesta HTTP y referencia coinciden en el primer grupo. Commit sugerido `feat(api): derive operation contracts and verify HTTP responses`.

<a id="matriz"></a>

## 03 · RBAC y permisos efectivos

**Rama** — `feat/rbac-core`. Depende del catálogo de 02.

**Archivos** — `Z/schemas/user.ts`, `Z/permissions.ts`, `S/utils/roleUtils.ts`, `S/middleware/authMiddleware.ts`, `S/controllers/userController.ts`, `S/controllers/settingsController.ts` y las rutas afectadas. Crear `S/services/authorizationService.ts` y `S/__tests__/routes/adminPermissions.test.ts`. Ampliar `S/__tests__/routes/userRoleRoutes.test.ts`.

### Matriz propuesta para revisión humana

La tabla describe la política inicial sugerida. Antes de activarla, comparar el acceso de las cuentas reales y documentar los cambios. Hoy existen operaciones de donaciones permitidas a `STAFF_ROLES`. La propuesta reduce ese acceso.

| Permiso | helper | mod / moderator | admin | developer | owner |
| --- | :---: | :---: | :---: | :---: | :---: |
| `panel.access` | Sí | Sí | Sí | Sí | Sí |
| `tickets.manage` | Sí | Sí | Sí | Sí | Sí |
| `moderation.manage` | — | Sí | Sí | — | Sí |
| `news.manage` | — | — | Sí | — | Sí |
| `users.read` | — | — | Sí | Sí | Sí |
| `rewards.manage` | — | — | Sí | — | Sí |
| `donations.manage` | — | — | — | — | Sí |
| `audit.read` | — | — | Sí | Sí | Sí |
| `settings.write` | — | — | — | Sí | Sí |
| `console.execute` | — | — | — | Sí | Sí |
| `roles.assign` | — | — | — | — | Sí |

**Decisiones pendientes antes de activar la matriz**

- [ ] Asignar explícitamente `staff`, `killu`, `killuwu` y `neroferno`. Revisar si `founder` es solo un distintivo, como sugiere shared. Mantener fuera del panel a `user`, `donor` y roles desconocidos.
- [ ] Delimitar `users.update`, `mods.upload`, tareas internas, acceso de lectura a finanzas y permisos por clave de configuración. Acordar si habrá responsabilidades adicionales fuera de la tabla. Proteger la última cuenta de recuperación con 2FA.
- [ ] Mantener `service` separado de roles humanos. Conservar la integración explícita del bot en el puente de chat sin conceder acceso al panel o a operaciones personales.

**Interfaz** — `permissionsFor(role: UserRole): readonly Permission[]` en el servidor. `requirePermission(permission: Permission): RequestHandler` valida al actor actual. El controlador comprueba además la relación con el recurso solicitado. La identidad administrativa se obtiene de `profiles.role`.

- [ ] Escribir casos parametrizados por rol, operación y alcance. En denegación, comprobar 403 y cero invocaciones de la mutación. Probar rol desconocido, ausencia de perfil, metadatos editables, recurso ajeno y credencial de servicio.
- [ ] Consolidar las listas de roles y eliminar coincidencias parciales. Revisar `S/routes/{admin,user,settings,donation,ticket,log,roadmap,gacha,bridge}Routes.ts` y clasificar el resto de las rutas por acceso público, propio, administrativo o de servicio.
- [ ] Aplicar permiso y 2FA a cada operación administrativa, también fuera de `/api/admin`. Mantener accesibles las rutas personales de soporte y enrolamiento. Respetar la jerarquía y bloquear autoascensos y permisos no delegables.
- [ ] Probar `revokedRoleIsDeniedOnNextRequest` conservando el mismo token. La caché actual dura 60 segundos. Revalidar privilegios en las operaciones privadas e invalidar sesiones elevadas ante cambio de rol, cierre o desactivación del 2FA, incluso entre instancias.
- [ ] Ejecutar `pnpm --filter @crystaltides/server test adminPermissions userRoleRoutes bridgeQueue ticketRoutes`. Comprobar permisos y límites de los actores autorizados, además de las denegaciones.

**Cierre** — Cada operación privada tiene política explícita y una prueba directa de autorización. Commit sugerido `feat(auth): enforce permissions and invalidate revoked access`.

## 04 · Entrada al panel y segundo factor

**Rama** — `feat/admin-access-gate`. Depende de 02, 03 y el transporte de 05.

**Archivos** — `S/app.ts`, `S/routes/adminRoutes.ts`, `S/controllers/twoFactorController.ts`, `S/services/twoFactorService.ts`, `C/App.tsx`, `C/pages/AdminPanel.tsx`, `C/components/Admin/AdminMobileNavbar.tsx`, `C/components/Admin/Admin2FAModal.tsx` y `C/services/adminAuth.ts`. Crear `C/components/Admin/AdminAccessGate.tsx` y `C/components/Admin/adminTabs.ts`.

| Estado | Interfaz esperada | Consultas permitidas |
| --- | --- | --- |
| Resolviendo sesión | Indicador de carga | Sesión |
| Visitante | Redirección a `/login` | Ninguna consulta administrativa |
| Falta permiso | Acceso restringido | Solo comprobación de acceso |
| Inscripción o verificación pendiente | Únicamente el paso requerido | Acceso y autenticación |
| Acceso concedido | Pestañas autorizadas | Solo las permitidas |
| Sesión elevada vencida | Volver a verificar | Cancelar y purgar información privada |
| Fallo de red | Acceso cerrado con reintento | Solo nueva comprobación |

- [ ] Crear `S/__tests__/routes/adminAccess.test.ts` y ampliar `S/__tests__/routes/twoFactorRoutes.test.ts`. Verificar la tabla, cookie de otro sujeto, expiración, cierre y recarga. Distinguir inscripción de verificación.
- [ ] Implementar `GET /api/admin/access` con respuesta `ApiResult<AdminAccess>` y límite independiente del utilizado para subir mods. Validar segundo factor vigente para el mismo usuario y sesión.
- [ ] Reutilizar la cookie firmada HttpOnly, Secure en producción, con vigencia administrativa actual de 15 minutos. Probar orígenes permitidos, envío de credenciales y protección CSRF. Tras migrar los consumidores, retirar `adminToken` del JSON y `x-admin-token` del flujo web.
- [ ] Montar `AdminAccessGate` antes del contenido. Centralizar en `adminTabs.ts` la clave, permiso, etiqueta traducida y componente. Compartir el registro en escritorio, móvil y renderizado. Filtrar acciones y consultas del resumen.
- [ ] Ampliar `C/__tests__/pages/AdminPanel.test.tsx` y `E/auth-guard.spec.ts`. Interceptar las peticiones de usuarios, auditoría y donaciones. Esperar cero solicitudes privadas antes del acceso. Verificar recarga, caducidad, navegación directa y menú móvil.
- [ ] Ejecutar `pnpm --filter @crystaltides/server test adminAccess twoFactorRoutes`, `pnpm --filter @crystaltides/client test AdminPanel` y `pnpm --filter @crystaltides/client test:e2e auth-guard.spec.ts`.

**Cierre** — No se renderiza el panel bajo un modal de verificación ni se consulta información privada de forma anticipada. Commit sugerido `feat(admin): gate panel rendering on verified access`.

## 05 · Cliente HTTP y caché por sesión

**Rama** — `refactor/frontend-api-client`. Depende de 02. Puede prepararse junto con 03 y debe estar integrado antes del flujo completo de 04.

**Archivos** — Crear `C/services/apiClient.ts` y `C/__tests__/services/apiClient.test.ts`. Migrar `C/utils/apiConfig.ts`, `C/services/apiService.ts`, `C/services/adminAuth.ts`, `C/hooks/useAdminData.ts` y `C/context/AuthContext.tsx`.

- [ ] Escribir `lateResponseAfterSignOutIsDiscarded`. Retardar la respuesta de A, cambiar a B y comprobar que el contenido de A no aparece en pantalla ni en la caché de B.
- [ ] Implementar `apiRequest<T>(path: string, schema: z.ZodType<T>, options: RequestInit & { auth: 'public' | 'session' | 'admin' }): Promise<T>`. Validar el cuerpo con el esquema de la operación. Convertir errores a códigos traducibles. Usar `API_URL` y aceptar solo rutas de la API prevista.
- [ ] Aislar claves de consulta privadas por usuario y alcance. Cancelar solicitudes y purgar datos al salir, perder permisos o expirar el 2FA. Desactivar reintentos automáticos de mutaciones sin garantía de idempotencia.
- [ ] Corregir las rutas antiguas de `apiService.ts` tras localizar sus consumidores. El directorio del equipo está en `/api/users/staff` y las tareas en `/api/staff/tasks`. Una lista de miembros no demuestra presencia en línea.
- [ ] Ejecutar `pnpm --filter @crystaltides/client test apiClient AdminPanel Admin2FAModal`. Verificar URL por entorno, envío de sesión solo cuando procede, errores 401/403 y cambio de cuenta.

**Cierre** — El transporte compartido consume los contratos del primer grupo y no mezcla sesiones. Commit sugerido `refactor(client): centralize API transport and private cache lifecycle`.

## 06 · Datos reales del panel

**Rama** — `fix/admin-real-data`. Depende de 04 y 05.

**Archivos** — `S/routes/serverRoutes.ts`, `S/routes/serverStatusRoutes.ts`, `C/hooks/useAdminData.ts`, `C/components/Admin/DashboardOverview.tsx`, `C/__tests__/components/Admin/DashboardOverview.test.tsx` y `S/__tests__/routes/contractSymmetry.test.ts`.

- [ ] Reproducir el caso en que `/api/server/status/live` informa conexión y `/api/server/resources` devuelve el estado fijo desconectado. Esperar conectividad real y recursos sin medición. Probar además cero jugadores como lectura válida.
- [ ] Usar el sondeo real para conectividad y jugadores. Separar CPU, memoria y presencia del equipo. Para cada fuente sin proveedor, representar explícitamente «no disponible». Retirar los valores ficticios 24576 y 100 cuando falte la medición.
- [ ] Diferenciar el arreglo fijo de `/api/server/staff` de una respuesta válida sin miembros conectados. Acordar la señal de disponibilidad en Zod y el adaptador antes de retirar el formato heredado. Mantener las propiedades de simulación aisladas en pruebas y demostraciones.
- [ ] Probar con un helper que no se solicitan estadísticas de donaciones ni auditoría. Ejecutar `pnpm --filter @crystaltides/client test DashboardOverview` y `pnpm --filter @crystaltides/server test serverStatusRoutes contractSymmetry`.

**Cierre** — Cada tarjeta expone una medición verificable o un estado de disponibilidad fiel. Commit sugerido `fix(admin): distinguish missing telemetry from real zero values`.

## 07 · Páginas públicas y contenido administrable

**Rama** — `refactor/public-dynamic-data`. Depende de 05. Cada fila admite un cambio independiente con su prueba.

| Archivos en C/ | Cambio y prueba de aceptación |
| --- | --- |
| `pages/Donors.tsx`, `components/Admin/DonorsManager.tsx` | Consumir `donors_list` sin reemplazar descripciones editadas por texto fijo. Borrar el último donante, recargar y comprobar lista vacía. La restauración de valores predeterminados debe ser una acción explícita. |
| `pages/Contests.tsx` | Retirar `DEFAULT_WINNERS`. Con cero, uno o dos resultados, mostrar solo puestos confirmados y señalar los pendientes. |
| `pages/Blog.tsx` | Retirar `DEFAULT_FALLBACK_NEWS` del flujo público. Con 200 vacío, mostrar ausencia de publicaciones. Con 503, ofrecer reintento. Con datos válidos, conservar la fecha original. Verificar los tres estados en ES/EN. |
| `pages/Status.tsx`, `pages/Vote.tsx` | Centralizar la dirección, versión y portales. Usar configuración de entorno para valores de despliegue y ajustes públicos validados para contenido editable. Verificar dos entornos sin cambiar componentes. |
| `components/Launcher/RewardsPage.tsx` | Conservar el calendario y los límites de la demostración de 01A. Comprobar que la API de producción no aparece como destino fijo de la vista previa. |

- [ ] Ampliar `C/__tests__/pages/Blog.test.tsx` y crear `C/__tests__/pages/PublicData.test.tsx` con los casos de la tabla. Incluir carga, lista vacía, respuesta inválida, error y recuperación.
- [ ] Migrar una fila por vez. Conservar constantes de estilos e iconos en el código. Mantener los datos ficticios en pruebas, Storybook o demostraciones claramente identificadas.
- [ ] Ejecutar `pnpm --filter @crystaltides/client test PublicData Blog DonorsManager RewardsPage`. Verificar que los datos editados persisten tras invalidar la caché y recargar.

**Cierre** — Ningún error de red inventa noticias, personas, premios ni resultados. Commit sugerido `fix(web): render verified public data and explicit empty states`.

## 08 · Paridad de idiomas

**Rama** — `refactor/i18n-parity`. La regla de traducción se aplica desde la primera tarea de interfaz. Esta fase automatiza su comprobación.

- [ ] Ampliar `C/__tests__/i18n.test.ts` para comparar recursivamente las claves de `C/locales/es/global.json` y `C/locales/en/global.json`, además de sus variables de interpolación. Leer los objetos de ambos idiomas directamente para que la reserva al español no oculte claves ausentes.
- [ ] Revisar `C/pages/AdminPanel.tsx`, `C/components/Admin/AdminMobileNavbar.tsx`, `C/pages/Newspaper.tsx` y las vistas de 06–07. Sustituir encabezados, etiquetas accesibles, mensajes y textos alternativos fijos por claves de traducción.
- [ ] Ejecutar `pnpm --filter @crystaltides/client test i18n AdminPanel AdminMobileNavbar`. Probar `?lang=es` y `?lang=en` en móvil y escritorio, incluida la vista de verificación y los errores.

**Cierre** — Claves e interpolaciones simétricas y navegación completa en cada idioma. Commit sugerido `test(i18n): enforce Spanish and English catalog parity`.

## 09 · Seguridad transversal

**Rama** — `security/web-hardening`. Introducir los controles indispensables junto con la operación que protegen y usar esta revisión para comprobar el conjunto.

- [ ] Verificar `S/app.ts`, `S/middleware/csrfGuard.ts` y `S/middleware/rateLimitMiddleware.ts` con solicitudes de prueba desde orígenes admitidos y rechazados. Comprobar límites específicos de verificación, comandos y cargas. Verificar también la CSP del HTML servido por el cliente.
- [ ] Revisar `S/routes/adminRoutes.ts`, `S/controllers/adminController.ts` y `S/routes/bridgeRoutes.ts`. Probar permiso y 2FA antes de procesar archivos o comandos. Verificar tamaño y formato, y conservar el alcance explícito del bot.
- [ ] Comprobar en base aislada las políticas de `profiles` y recompensas con usuarios sintéticos. Una cuenta ordinaria no puede actualizar su rol. Registrar actor, acción, recurso, resultado e identificador de solicitud sin secretos.
- [ ] Revisar `S/routes/serverStatusRoutes.ts` y `S/utils/responseHandler.ts`. Eliminar mensajes internos del sondeo en respuestas públicas y detalles de 5xx. Añadir las aserciones en `S/__tests__/routes/serverStatusRoutes.test.ts`.
- [ ] Ejecutar `pnpm --filter @crystaltides/server test rateLimiting bridgeQueue userRoleRoutes serverStatusRoutes adminPermissions`. Revisar además los resultados de Trivy, análisis de imágenes, dependencias y detección de secretos del commit candidato.

**Cierre** — Cero autorizaciones implícitas en la superficie administrativa revisada y evidencia de los controles. Commit sugerido `fix(security): verify privileged operations and sanitize public errors`.

## 10 · Publicación controlada

**Rama prevista** — `release/web-stable`. Depende de las fases incluidas en la entrega. La corrección de privacidad de 01A puede publicarse separadamente con sus propios controles.

### Verificación final desde la raíz

```powershell
pnpm --filter @crystaltides/shared build
pnpm --filter @crystaltides/server lint
pnpm --filter @crystaltides/client lint
pnpm --filter @crystaltides/server build
pnpm --filter @crystaltides/client exec tsc --noEmit
pnpm --filter @crystaltides/client build
pnpm --filter @crystaltides/server test
pnpm --filter @crystaltides/client test
pnpm --filter @crystaltides/client test:e2e
git diff --check
```

Usar el entorno de pruebas del proyecto para Playwright. Si falta un navegador, una dependencia o una base aislada, registrar la comprobación como pendiente. Exigir salida correcta de cada comando aplicable y conservar la lista de pruebas ejecutadas.

- [ ] Comparar el contrato con la revisión anterior y revisar consumidores web, launchers y bot. Revisar la matriz aprobada contra cada operación privada y confirmar que existe una cuenta de recuperación verificada.
- [ ] Registrar el SHA probado, los controles de CI, las migraciones compatibles, el digest anterior y el candidato. Elegir una sola vía de publicación para OCI con trazabilidad entre código e imagen.
- [ ] Ensayar en preproducción la actualización compatible del servidor y después del cliente. Verificar anonimato, usuario ordinario, personal autorizado, expiración del 2FA, revocación y canje concurrente.
- [ ] Tras autorizar la publicación, registrar la revisión que atiende tráfico y revisar las tasas de 401, 403, 5xx y errores de canje. Si falla la privacidad, suspender la lectura afectada. Si hay abonos incorrectos, detener el canje y conciliar las operaciones antes de reanudarlo.
- [ ] Ensayar la vuelta a una imagen compatible que mantenga las protecciones de privacidad. Preservar los datos y el historial de reclamos. Evitar revertir tablas como mecanismo de recuperación de la aplicación.

**Cierre** — La versión desplegada se puede relacionar con la revisión probada y existe una reversión comprobada. Conservar el resultado en el registro de la entrega.

## Registro de sesión para retomar en T3 Code y Claude Code

Actualizar al terminar cada bloque. Incluir referencias reproducibles y omitir datos personales o secretos.

| Dato | Estado de la sesión |
| --- | --- |
| Última revisión de referencia | `develop@bb0f12f` del 20 de diciembre de 2026 |
| Próximo trabajo | Correcciones de la demo de 01A, servicios de 01B y revisión independiente de Codex |
| Sesiones previstas | Codex coordina, Claude Opus 5.6 implementa y una sesión nueva de Codex revisa |
| Acceso directo de este chat a T3 Code | Se reanudaron 01A y la persistencia de 01B con `claude-opus-5-6` y esfuerzo `xhigh` confirmado en T3 |
| Rama de implementación y responsable | Claude Opus 5.6 en `fix/roadmap-stabilization` para 01A y `t3/roadmap-streak-persistence` para el SQL de 01B. Árboles separados |
| Commit revisado y controles ejecutados | Diagnóstico `63f1cdf` revisado. Pruebas de base `bb0f12f` y de la #38 `4668d0c` detalladas abajo |
| Imagen activa de OCI y versión de base | Ambas imágenes etiquetadas con `a376487`. Migración `20261220181111` en Supabase |
| Decisiones por resolver | Roles especiales y permisos sensibles de 03 |
| Próxima revisión | Codex en sesión nueva sobre el diff completo del SHA 01A, con repetición de las regresiones |

### Seguimiento del 21 de diciembre de 2026 · Chile

| Fase | Responsable | Estado | Pruebas | Revisión | Bloqueos |
| --- | --- | --- | --- | --- | --- |
| 00 · Diagnóstico | Codex | COMPLETADO | 19/19 pruebas, tipos de cliente y servidor, 4/4 ensayos SQL | Codex independiente reprodujo 19/19 en `bb0f12f` | Ninguno |
| 01A · Privacidad y demostración | Opus 5.6 / Codex | CORRECCIONES | `54babb1`: cliente 1004/1004, servidor 420/420 en `a6bc40e`. Codex repitió 42/42 y 41/41 | Codex pide cambios. Un bloqueo, un hallazgo importante y uno menor en ronda 2. Otro preexistente pasa a 01B | CI pendiente, sin comprobación en navegador |
| 01B · Integridad de premios | Opus 5.6 / Codex | EN IMPLEMENTACIÓN | SQL `25de345`: 41/41 en ambos motores, repetido por coordinación | Ronda 1 corregida. Codex pendiente sobre `25de345` | Servicios en curso. CrystalCore [#3](https://github.com/UltraXn/Crystalcore/pull/3) en borrador, se publica después de la web |
| 02 · Contratos HTTP | Opus 5.6 / Codex | PENDIENTE | Pendientes | Pendiente | 01B |
| 03 · Permisos efectivos | Opus 5.6 / Codex | PENDIENTE | Pendientes | Pendiente | 02 y política de negocio |
| 05 · Cliente y caché | Opus 5.6 / Codex | PENDIENTE | Pendientes | Pendiente | 02 |
| 04 · Administración y segundo factor | Opus 5.6 / Codex | PENDIENTE | Pendientes | Pendiente | 03 y 05 |
| 06 · Panel | Opus 5.6 / Codex | PENDIENTE | Pendientes | Pendiente | 04 |
| 07 · Contenidos | Opus 5.6 / Codex | PENDIENTE | Pendientes | Pendiente | 06 |
| 08 · Idiomas | Opus 5.6 / Codex | PENDIENTE | Pendientes | Pendiente | 07 |
| 09 · Seguridad | Opus 5.6 / Codex | PENDIENTE | Pendientes | Pendiente | Revisiones de cada entrega |
| 10 · Publicación controlada | Codex y responsable de CrystalTides | PENDIENTE | Pendientes | Pendiente | SHA final, CI y autorización antes de publicar |

#### 00 · Evidencia comprobada en lectura

- Base de validación aislada en `origin/develop@bb0f12f438609d0d93c66c3305621ed9a6d5f75b`. El checkout principal conserva su rama y sus cambios. La rama local `develop` estaba dos commits por detrás en `302a8ca`. Plan recuperado de `84802ad`. Node 24.12.0, pnpm 10.29.3 y tgrep 1.0.5. T3 anuncia delegación entre proveedores a Claude Code con `claude-opus-5-6`.
- [#37](https://github.com/UltraXn/CrystalTidesSMP-Project/pull/37) abierta, `3db988f`, un commit detrás. 10 controles con éxito, dos omitidos, uno neutro y dos fallos, imagen del cliente y Trivy. [#38](https://github.com/UltraXn/CrystalTidesSMP-Project/pull/38) abierta, `4668d0c`, un commit detrás. 13 con éxito, dos omitidos, uno neutro y tres fallos, los dos anteriores y Playwright. Los registros muestran el paquete brotli-libs, dependencias Python y tres casos E2E fallidos. Ambas ramas siguen separadas de develop.
- [#39](https://github.com/UltraXn/CrystalTidesSMP-Project/pull/39) integrada como `bb0f12f`, 19 controles con éxito, dos omitidos y uno neutro sobre `aa6f536`. El cambio afecta a las imágenes, dependencias, pruebas visuales y calendario. [#36](https://github.com/UltraXn/CrystalTidesSMP-Project/pull/36) cerrada sin integrar en main, `99d1ded`, 3 controles con éxito, dos omitidos, uno neutro y fallo de Playwright. Las cuatro PR tienen revisiones de comentario y cero conversaciones sin resolver. Cada nuevo candidato requiere su propia CI.
- OCI, consulta con Docker en modo lectura. Web y API en ejecución con etiqueta `a37648771e995c3d9d40f452fc58d90fb959efdf`, igual al HEAD del árbol de construcción de la VM y al registro de transición manual desde develop. Digest web `sha256:c85726a2121a49b9594a9adace31b32726f33c72c743414176cee9ad90928994`. Digest API `sha256:e724972fa070b19444246f767f08c6898b6756d7630e12056f2dc76f179d8e23`. La etiqueta interna de revisión de la web corresponde a Nginx. El flujo `deploy-oci.yml` requiere main y `OCI_DEPLOY_ENABLED=true`. No se activó ninguna publicación.
- Supabase, historial de migraciones y metadatos de catálogo. Consta `20261220181111_roadmap_streak_tables` aun estando #37 abierta. Sin entrada separada de la migración de octubre con nombre de rachas. Las cuatro claves únicas son día, usuario, usuario y logro, usuario y título. Las cuatro tablas tienen RLS activo, cero políticas, cero privilegios de tabla para `anon` y `authenticated`, y lectura, inserción y actualización para `service_role`. No se consultaron filas de usuarios ni se aplicó SQL de escritura en producción.
- PostgreSQL 16 Alpine sin red y con almacenamiento temporal, esquema mínimo `auth.users` y roles de Supabase simulados. Se ejecutaron en orden los dos archivos SQL de #37 en una base limpia y en otra con una fila previa sin índice único. Se repitieron ambos archivos en cada base. Las cuatro comprobaciones de claves, RLS, permisos y conservación de la fila pasaron. El ensayo cubre esas dos migraciones, no el historial completo de Supabase.
- En `bb0f12f` se ejecutaron `pnpm install --frozen-lockfile`, `pnpm --filter @crystaltides/shared build` y estas pruebas con Vitest 5.1.2. Servidor, `__tests__/routes/roadmapRoutes.test.ts` 10/10 y `__tests__/gachaBalanceService.test.ts` 4/4. Cliente, `src/__tests__/components/Launcher/RewardsPage.test.tsx` 5/5. Estas 19 pruebas iniciales no cubren el contrato de privacidad de 01A.
- Prioridad alta. Tanto `a376487` como `bb0f12f` admiten un identificador de consulta en ausencia de sesión. Se constató por lectura de código, sin solicitar rachas reales. La #38 quita esa selección pero faltan las garantías de identidad humana, error de lectura y separación de la vista previa.
- Codex independiente revisó el diagnóstico `84802ad..63f1cdf` y reprodujo las 19 pruebas de la base. La coordinación comprobó también los tipos con `pnpm --filter @crystaltides/client exec tsc --noEmit` y el equivalente del servidor. Se desglosaron los controles de cada PR para separar los omitidos y neutros de los que tuvieron éxito.
- En esa misma base, `pnpm --filter @crystaltides/server run lint` y `pnpm --filter @crystaltides/client run lint` terminaron con código 0. Hubo 14 advertencias en servidor y 55 en cliente. En particular, `changeBalance` marca complejidad cognitiva 18 y se revisará al trabajar 01B. La exigencia para las funciones modificadas sigue siendo 15.

#### 01A · Contraste inicial antes del candidato

- Reproducción de #38 sobre `4668d0c6d2e8715d6eb81abc2406833e86d677ec` en un checkout de verificación, sin modificar la PR. Tras compilar shared, pasaron las 12 pruebas de rutas y las 6 de RewardsPage indicadas en 01A. Incluyen los casos de invitado y selección del titular, pero también una expectativa de racha ficticia tras recibir 401 que debe cambiar.
- El montaje comprobado sigue la ruta `/about-redesign` y pasa por `AboutRedesign`, `MainLayout` y `RewardsPage`. La prueba E2E de `/launcher` recorre otra vista. No se localizó una vista web autenticada que consuma la racha.
- Alcance ajustado por la revisión del middleware. También se exige denegar acceso al caducar una sesión previamente válida durante los 60 segundos de caché, tanto para lectura como para canje. Si lo requiere la prueba, el mismo autor puede modificar el middleware y su prueba específica preservando los demás consumidores. Quedan por verificar también la cuenta de servicio, el fallo de lectura y la ausencia de llamadas privadas desde la demostración.
- La entrega de 01A sigue pendiente de SHA, revisión independiente y CI. Sin integración ni despliegue.

#### 01B · Preparación de persistencia

- El responsable confirmó el reparto de fichas, prestigios y monedas y autorizó las dos migraciones únicamente en local. La decisión está en la sección 01B. Al consultar solo el recuento de configuración de Supabase había cero días, por lo que se contrastó el calendario inicial del servidor con el catálogo compartido.
- Sobre `bb0f12f` pasaron 33 pruebas agrupando `gachaBalanceService`, `gachaService`, `gachaRollLock`, `gacha.property` y `routes/roadmapRoutes` en Vitest. Se solapan con las de 00. Pasaron también las 6 pruebas de `pnpm --filter @crystaltides/server test:integration:db` en MySQL 8.0 desechable. La prueba genérica de idempotencia usa una función interna de prueba. Estos resultados no verifican aún la recuperación de la racha entre los dos motores.
- T3 aceptó la tarea de persistencia de 01B para `claude-opus-5-6` en un worktree separado. La ficha se basa en las reglas de `cb644c6`. Su alcance de escritura son las dos nuevas migraciones y sus pruebas de integración aisladas. Quedan pendientes los resultados del autor, la revisión independiente y la verificación local de ese SHA en ambos motores.
- Tras la interrupción de Docker se conservaron los archivos de las dos ramas. La coordinación comprobó que Docker 29.10.2 ejecuta PostgreSQL 16.16 y MySQL 8.0.46 en contenedores sin red. Esta comprobación solo acredita la disponibilidad de los motores.

#### Coordinación provisional del 21 de diciembre, 21:30

- Codex agotó su cuota durante la revisión de `b0cb12e` y vuelve a las 00:36 del 22. Una sesión de Claude Code coordina hasta entonces. Sus lecturas y repeticiones de pruebas no sustituyen la revisión independiente de Codex, que sigue pendiente para `25de345` y para el candidato final de 01A.
- 01A, `a6bc40e`. La lectura y el canje de rachas exigen una sesión humana validada en cada petición. Hallazgos en la demostración. El calendario de respaldo inventa premios sin avisar, el día 29 muestra una ficha en lugar de dos, los giros aparecen como multiplicados y el importe del día 30 está fijado en la traducción.
- 01B, `25de345`. Solo el titular gasta sus fichas. Queda en curso la conexión con los servicios en `fix/roadmap-recoverable-claims`, que combina localmente ambos candidatos.
- Regla de saldo confirmada por el responsable. Conservar todo el saldo propio en cada cambio de vínculo, sin sumar dos veces la copia del perfil ni heredar saldo ajeno. MySQL manda mientras haya vínculo y PostgreSQL cuando no lo haya.
- Bloqueo de publicación para 01B, comprobado por lectura del CrystalCore fijado `b4381ce`. `ProfileModule` carga `gacha_balance` al entrar el jugador y lo reescribe en valor absoluto al salir, por lo que se pierden los abonos y gastos hechos desde la web durante la sesión de juego. `/link` retira `web_user_id` de la fila anterior y deja allí sus monedas. La copia local del plugin, sin commit, ya elimina la primera escritura. La segunda sigue sin corregir. Las fichas usan otra tabla y no se ven afectadas.
- Decisión reversible para el canje. Primero el giro gratuito periódico, después las fichas del nivel y por último KC.
- Decisión del responsable. Los días 7, 14, 21 y 28 anuncian KC, sin objetos. Añadido a la ronda de 01A.
- Verificación de coordinación en un árbol separado, sobre los SHA exactos. En `25de345` pasaron las 41 pruebas de integración con PostgreSQL y MySQL. Con el SQL anterior de `b0cb12e` falla solo la regresión del titular, 1 de 15, por lo que la prueba detecta el defecto. En `a6bc40e` pasaron 420 de 420 en servidor, 12 de 12 en RewardsPage y los tipos de ambos paquetes.
- El responsable autorizó corregir CrystalCore. PR #3 en borrador, `f3dbf17`, 37 de 37 pruebas locales, 17 contra MySQL 8. El plugin deja de reescribir el saldo, la Bolsa opera sobre el valor guardado y `/link` y `/unlink` anotan en `web_balance_handoffs` lo que la web debe mover. Orden obligatorio, primero la web con la liquidación de esa tabla y después el plugin. La liquidación está encargada al autor de 01B. Implementó la sesión coordinadora, por lo que también necesita revisión independiente.
- CrystalCore #3, `f3dbf17`. CI correcto con 37 de 37 pruebas y ninguna omitida.

#### Revisiones independientes del 22 de diciembre

- 01A, `54babb1`, Codex xhigh en sesión nueva. La validación humana renovaba 60 segundos la caché que usan las demás rutas, de modo que una sesión caducada seguía aceptándose allí. La demostración podía enviar cookies. Quedaban multiplicadores fijos en las traducciones. Vuelven al autor. La lectura fallida de `/config` se presenta como éxito desde antes de este cambio y la corrige 01B.
- CrystalCore #3. La primera sesión de Codex se interrumpió por un filtro de su proveedor, sin veredicto. Antes reprodujo que un reembolso o una venta en espera pagaban al nuevo titular de la cuenta. Corregido en `e662a0e`, 42 de 42 pruebas en MySQL 8.0 y MariaDB 11.4. Segunda revisión en curso.
- Economía única. El responsable quiere el mismo dinero en el juego y en la web. Banco 1.1.1 guarda monedas físicas y CrystalCore no lee su base, porque busca columnas inexistentes. Propuesta, registrar el saldo web como almacén de Banco en una PR posterior a 01B. Pendiente la decisión sobre las monedas físicas.
- CrystalCore #3, segunda revisión sobre `e662a0e`, Codex xhigh. Pide cambios. Confirmó pérdida y duplicación de monedas en casos de reembolso, capitalización del UUID y vínculos simultáneos, y que las operaciones de la Bolsa necesitan un registro persistente. La PR pausa la Bolsa, como el diseño documentado en `specs/02-market-economy.md`, y corrige los vínculos. 32 de 32 pruebas en MySQL 8.0 y MariaDB 11.4. Tercera revisión solicitada.
- CrystalCore #3, tercera revisión sobre `a76e198`, Codex xhigh. Sin pérdidas de KC en 450 operaciones simultáneas por motor. Pide cambios por una carrera entre dos códigos del mismo usuario, que borraba Discord y niveles en MySQL, y por saldos mostrados desactualizados. Corregido en `3e83bc7`, 34 de 34 pruebas en ambos motores. Cuarta revisión en curso. La misma carrera se comprueba en la web dentro de 01B.
- CrystalCore #3, cuarta revisión sobre `3e83bc7`, Codex xhigh. Sin pérdidas ni duplicaciones de saldo y con la carrera corregida en ambos motores. Pide un cambio importante, que `/link` y `/unlink` respondan con el módulo de perfiles desactivado, y tres menores. Corregidos con 37 de 37 pruebas en ambos motores. Quinta revisión en curso, limitada a esos cambios.
- CrystalCore #3, cierre de la ronda de revisiones en `b9648b9`. La quinta sesión se interrumpió por el filtro del proveedor. La sexta, sobre `0aa1587`, repitió 37 de 37 pruebas y dejó dos observaciones sobre el delta. Se retiró el código de compra y venta que quedaba y se ampliaron las comprobaciones de desbordamiento, con 36 de 36 pruebas en ambos motores. Se mantiene la relectura de perfiles al repetir un vínculo con un código válido, por ser inocua. La conservación de saldo se aprobó sobre `3e83bc7` y `LinkedBalance` no cambió después. El último commit no tiene revisión independiente. Pendientes, prueba en Paper, despliegue previo de la web y una carrera anterior de `GachaModule` al guardar niveles.
