# Política de acceso de la API

Matriz aprobada el 22 de diciembre de 2026. La aplica `services/authorizationService.ts` y la
comprueba ruta por ruta `__tests__/routes/adminPermissions.test.ts`: una ruta nueva sin clasificar
rompe la suite.

## Reglas

- El rol se lee de `profiles.role` en cada operación con permiso. La caché de identidad de 60 s solo
  sirve a operaciones personales y no puede conceder nada.
- Todo permiso exige además un segundo factor verificado hace menos de 15 minutos por la misma
  persona, con el mismo rol, en la misma sesión y con el mismo factor. Cambiar de rol, cerrar la
  sesión o desactivar el 2FA lo invalida desde la siguiente petición, en cualquier instancia.
- Inscribir y verificar el 2FA nunca exige un 2FA previo.
- El bot (`BOT_API_KEY`) no es una persona ni tiene permisos. Solo entra en
  `POST /api/bridge/queue`, y solo para retransmitir chat.
- Nadie cambia su propio rango. La base de datos impide quedarse sin cuentas propietarias
  (`20261222_role_safeguards.sql`).

| Código de la denegación (403) | Significado                                       |
| ----------------------------- | ------------------------------------------------- |
| `INSUFFICIENT_PERMISSIONS`    | El rol no tiene el permiso                        |
| `2FA_ENROLLMENT_REQUIRED`     | Falta inscribir el segundo factor                 |
| `2FA_REQUIRED`                | Falta verificarlo, caducó o es de otra sesión     |
| `HUMAN_SESSION_REQUIRED`      | Se usó la clave del bot en una ruta para personas |

## Matriz

`staff` equivale a `helper`; `mod`, a `moderator`; `neroferno` y `killuwu`, a `owner`. `user`,
`donor`, `founder` y cualquier rol desconocido no tienen permisos.

| Permiso             | helper | moderator | admin | developer | owner |
| ------------------- | :----: | :-------: | :---: | :-------: | :---: |
| `panel.access`      |   Sí   |    Sí     |  Sí   |    Sí     |  Sí   |
| `tickets.manage`    |   Sí   |    Sí     |  Sí   |    Sí     |  Sí   |
| `moderation.manage` |   —    |    Sí     |  Sí   |     —     |  Sí   |
| `news.manage`       |   —    |     —     |  Sí   |     —     |  Sí   |
| `users.read`        |   —    |     —     |  Sí   |    Sí     |  Sí   |
| `rewards.manage`    |   —    |     —     |  Sí   |     —     |  Sí   |
| `donations.manage`  |   —    |     —     |   —   |     —     |  Sí   |
| `audit.read`        |   —    |     —     |  Sí   |    Sí     |  Sí   |
| `settings.write`    |   —    |     —     |   —   |    Sí     |  Sí   |
| `console.execute`   |   —    |     —     |   —   |    Sí     |  Sí   |
| `roles.assign`      |   —    |     —     |   —   |     —     |  Sí   |

## Rutas del panel

Acceso anterior: **admin** = `admin`, `developer` y las cuentas propietarias; **personal** = las
anteriores más `helper`, `staff`, `mod` y `moderator`. «2FA» indica que ya lo exigía. Ahora lo
exigen todas. Las marcadas con † no estaban en la matriz y su permiso es una clasificación por
confirmar.

| Ruta                                                                       | Antes                 | Ahora                            |
| -------------------------------------------------------------------------- | --------------------- | -------------------------------- |
| `GET /api/admin/access`                                                    | no existía            | `panel.access`                   |
| `POST /api/admin/upload-mod` †                                             | admin                 | `settings.write`                 |
| `GET /api/users`                                                           | admin                 | `users.read`                     |
| `GET /api/users/staff`                                                     | personal              | `users.read`                     |
| `PATCH /api/users/:id/role`                                                | admin + 2FA           | `roles.assign`                   |
| `PATCH /api/users/:id/metadata` (medallas y logros) †                      | admin + 2FA           | `rewards.manage`                 |
| `GET /api/tickets`, `GET /api/tickets/stats`                               | personal              | `tickets.manage`                 |
| `DELETE /api/tickets/:id` †                                                | admin                 | `moderation.manage`              |
| `POST /api/tickets/ban`                                                    | admin + 2FA           | `moderation.manage`              |
| `POST /api/bridge/queue`                                                   | admin + 2FA, o el bot | `console.execute`, o el bot      |
| `GET`, `POST /api/donations`, `PUT /:id`, `GET /stats`                     | personal              | `donations.manage`               |
| `DELETE /api/donations/:id`, `POST /test`                                  | admin                 | `donations.manage`               |
| `POST /api/news`, `PUT`, `DELETE /:id`                                     | admin                 | `news.manage`                    |
| `POST /api/wiki`, `PUT`, `DELETE /:id` †                                   | personal              | `news.manage`                    |
| `POST /api/locations`, `PUT`, `DELETE /:id` †                              | personal              | `news.manage`                    |
| `POST /api/events`, `PUT`, `DELETE /:id` †                                 | admin                 | `news.manage`                    |
| `GET /api/events/:id/registrations` †                                      | personal              | `news.manage`                    |
| `POST /api/polls/create`, `/close/:id`, `PUT /update/:id`, `DELETE /:id` † | admin                 | `news.manage`                    |
| `POST /api/rules`, `PUT`, `DELETE /:id` †                                  | personal              | `settings.write`                 |
| `PUT /api/policies/:slug` †                                                | admin                 | `settings.write`                 |
| `PUT /api/settings/:key`                                                   | admin                 | `settings.write`                 |
| `PATCH /api/suggestions/:id/status`, `DELETE /:id` †                       | personal              | `moderation.manage`              |
| `GET /api/logs`, `GET /api/logs/commands`                                  | personal              | `audit.read`                     |
| `POST /api/logs` †                                                         | personal              | `panel.access`                   |
| `PUT /api/roadmap/admin/config`                                            | admin + 2FA           | `rewards.manage`                 |
| `POST /api/gacha/add-funds`                                                | admin + 2FA           | `rewards.manage`                 |
| `POST /api/bounties/trigger` †                                             | admin                 | `rewards.manage`                 |
| `POST /api/ai/generate-newspaper`, `/generate-boss-poll` †                 | admin                 | `news.manage`                    |
| `POST /api/ai/generate-quests` †                                           | admin                 | `rewards.manage`                 |
| `POST /api/ai/trigger-pipeline` †                                          | admin                 | `news.manage` y `rewards.manage` |
| `GET /api/ai/ops-report` †                                                 | personal              | `audit.read`                     |
| `GET /api/rag/search` †                                                    | personal              | `panel.access`                   |
| `GET /api/server/resources` †                                              | personal              | `panel.access`                   |
| `/api/staff/tasks` (9 rutas), `/api/staff/notes` (3 rutas) †               | personal              | `panel.access`                   |

## Rutas personales con un alcance mayor

La persona llega a lo suyo sin segundo factor. Para lo ajeno hace falta el permiso y el 2FA; antes
bastaba con el rol, que podía llevar 60 s en caché.

| Ruta                                                         | Antes, para lo ajeno                                | Ahora                                      |
| ------------------------------------------------------------ | --------------------------------------------------- | ------------------------------------------ |
| `PATCH /api/tickets/:id/status`, `GET`, `POST /:id/messages` | personal                                            | `tickets.manage`                           |
| `PUT`, `DELETE /api/forum/thread/:id` y `/posts/:id`         | personal                                            | `moderation.manage`                        |
| `DELETE /api/news/comments/:id`                              | personal, menos `owner` y `staff`                   | `moderation.manage`                        |
| `DELETE /api/profiles/comments/:id`                          | personal                                            | `moderation.manage`                        |
| `GET /api/settings`, `GET /:key` (claves privadas)           | admin, menos `owner`                                | `settings.write`                           |
| `GET /api/settings/admin_docs` †                             | admin, menos `owner`                                | `panel.access`                             |
| `GET /api/gacha/history/:userId`, `/status/:userId` †        | admin                                               | `rewards.manage`                           |
| `POST /api/gacha/roll` (otra cuenta o resultado forzado) †   | admin; además tiraba gratis en la página pública    | `rewards.manage`; al jugar paga como todos |
| `GET /api/users/profile/:username/full` (cartera)            | personal                                            | `users.read`                               |
| `POST /api/minecraft/link/init` (otra cuenta) †              | `admin`, `owner`, `developer`, `moderator`, `staff` | `moderation.manage`                        |
| `POST /api/uploads/image` (`content`, `admin-assets`) †      | personal                                            | `news.manage` o `settings.write`           |
| `POST /api/uploads/image` (`medals`) †                       | personal                                            | `settings.write`                           |

## Resto de rutas

- **Personales** (31): solo los datos de quien abre la sesión. Ya no aceptan la clave del bot.
- **Públicas** (43): sin cambios.
- **De otros sistemas** (4): `POST /api/ai/internal/run-pipeline`, `POST /api/rag/ingest` y los dos
  webhooks. Cada una comprueba su propio secreto, sin cambios.

La lista exacta está en `adminPermissions.test.ts`.
