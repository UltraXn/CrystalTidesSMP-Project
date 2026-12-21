# CrystalTides SMP · Plan de implementación del frontend, la API y el panel administrativo

> **Para T3Code y Claude Code** — Usar `superpowers:executing-plans` para ejecutar una tarea a la vez. Si el equipo decide delegar por tarea, usar `superpowers:subagent-driven-development`. Marcar `- [ ]` únicamente con evidencia del resultado.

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

### Inicio de la sesión

> Lee este plan completo y las reglas del monorepo. Trabaja primero en 00 y 01A. Comprueba las ramas y los cambios locales, contrasta las PR con la versión desplegada y reproduce el comportamiento con pruebas aisladas. Reutiliza el trabajo de las PR abiertas. Presenta los archivos modificados, los resultados y el siguiente bloqueo antes de continuar con la economía o los permisos.

**Reparto sugerido** — Una sesión implementa y la otra revisa el mismo cambio con pruebas independientes. Por ejemplo, Claude Code prepara el cambio y T3Code coordina el seguimiento y revisa el diff. Evitar que ambas sesiones escriban el mismo archivo simultáneamente. Los permisos de la tabla son decisiones de producto pendientes de revisión.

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

- [ ] Consultar los últimos commits, revisiones y controles de las cuatro PR. Si está disponible GitHub CLI, usar `gh pr view 38 --json state,baseRefName,headRefOid,mergeable,statusCheckRollup` y repetir para 37, 39 y 36.
- [ ] Comparar `docs/operations/oci-cutover-2026-12-19.md` y `.github/workflows/deploy-oci.yml`. El registro cita una construcción manual desde develop en `a37648771e99`. El flujo revisado exige main y habilitación explícita.
- [ ] Registrar en modo de lectura el digest y SHA de las imágenes web y API activas, y la versión de la migración. Si no hay evidencia, escribir «sin verificar» y mantener abierta la comprobación.
- [ ] Contrastar `DB/20261017_user_daily_streaks_unique_user.sql` y `DB/20261220_roadmap_streak_tables.sql` de #37 con el historial. Verificar instalación limpia, actualización y segunda ejecución en una base desechable con los roles y esquema de Supabase.
- [ ] Confirmar las cuatro tablas, las claves por día y usuario, las claves compuestas de títulos y logros, RLS y permisos efectivos para `anon` y `authenticated`. No repetir SQL en producción porque la PR siga abierta.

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
| `pages/Blog.tsx` | Retirar `DEFAULT_FALLBACK_NEWS` del flujo público. Con 200 vacío, mostrar ausencia de publicaciones. Con 503, ofrecer reintento. Nunca fechar una noticia de ejemplo como actual. |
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

## Registro de sesión para retomar en T3Code y Claude Code

Actualizar al terminar cada bloque. Incluir referencias reproducibles y omitir datos personales o secretos.

| Dato | Estado inicial |
| --- | --- |
| Última revisión de referencia | `develop@bb0f12f` del 20 de diciembre de 2026 |
| Próximo trabajo | 00 y 01A, revisar #38 antes de conectar el flujo de recompensas |
| Rama de implementación y responsable | Sin iniciar |
| Commit revisado y controles ejecutados | Pendientes de la sesión |
| Imagen activa de OCI y versión de base | Sin verificar |
| Decisiones por resolver | Roles especiales, permisos sensibles, mecanismo de entrega por tipo de premio |
| Próxima revisión | Registrar tarea, prueba pendiente, bloqueo y responsable al finalizar |
