# Vincular la cuenta de Minecraft con Microsoft

Está programado pero apagado: `microsoftLink: false` en `apps/web-client/src/config/features.ts`. La
web muestra «Próximamente» hasta completar estos pasos.

## Antes de activarlo

1. **MySQL del juego.** `GET /api/system/ready` tiene que responder `mysql: ok`. El vínculo se guarda
   en `linked_accounts`; si MySQL no responde, la API devuelve un error y no guarda nada.
2. **Modo del servidor de Minecraft.** Microsoft devuelve el UUID oficial de la cuenta. Solo coincide
   con el del juego si el servidor está en modo online, o si su proxy reenvía ese UUID. En modo offline
   el juego usa otro UUID, así que el vínculo no encontraría ni las estadísticas ni las monedas. El mundo
   de desarrollo conserva el modo offline (`CRYSTALCORE_BAREMETAL_DEV.md`).
3. **Azure.** En la aplicación `3974b918-cd84-4d60-8955-2ad65234d16b`, que también usa Launcher Lite,
   registrar estas URI de redirección, exactas:
   - `https://crystaltidessmp.net/ms-callback.html`
   - `https://www.crystaltidessmp.net/ms-callback.html`, porque `www` sirve la misma web sin redirigir
   - `http://localhost:5173/ms-callback.html`, solo para desarrollo

   La plataforma decide si hace falta un secreto:

   | Plataforma en Azure                  | `MICROSOFT_CLIENT_SECRET`                             |
   | ------------------------------------ | ----------------------------------------------------- |
   | Aplicaciones móviles y de escritorio | Vacío                                                 |
   | Web                                  | Obligatorio                                           |
   | Aplicación de página única (SPA)     | No sirve: el código lo canjea la API, no el navegador |

4. **API.** Definir `MICROSOFT_CLIENT_ID=3974b918-cd84-4d60-8955-2ad65234d16b` en
   `deploy/oracle-cloud/web/api.secrets.env` o en Vault. Microsoft solo canjea un código para la
   aplicación que lo pidió, así que tiene que ser igual que `MS_CLIENT_ID` en
   `apps/web-client/src/services/microsoftAuthWeb.ts`. Sin la variable, la API responde 500.
5. **Web.** Poner `microsoftLink: true` y desplegar.

## Cómo funciona

1. La web abre la ventana de Microsoft con un `state` y un desafío PKCE nuevos en cada intento.
2. Microsoft vuelve a `ms-callback.html`. Su script, `ms-callback.js`, entrega el código a la página que
   abrió la ventana. Va en un archivo propio porque la CSP bloquea los scripts en línea.
3. La página solo acepta mensajes de su propio origen y con el `state` de ese intento.
4. `POST /api/minecraft/link/ms-callback` canjea el código, comprueba el perfil con Xbox y Minecraft, y
   guarda el vínculo para quien tiene la sesión abierta. El navegador ya no escribe el UUID por su cuenta.

nginx guarda los `.js` en caché durante un año. Si `ms-callback.js` cambia, hay que renombrarlo.
