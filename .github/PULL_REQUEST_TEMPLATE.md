# 📝 Descripción del Cambio

<!-- Qué hace este PR y por qué es necesario. Si cierra un issue: "Closes #123". -->

## 🛠️ Tipo de Cambio

<!-- Los mismos tipos que exige commitlint -->

- [ ] 🚀 Nueva funcionalidad (`feat`)
- [ ] 🐞 Corrección de errores (`fix`)
- [ ] ⚡ Rendimiento (`perf`)
- [ ] 🧹 Refactorización (`refactor`)
- [ ] 🧪 Tests (`test`)
- [ ] 📚 Documentación (`docs`)
- [ ] ⚙️ CI, build o mantenimiento (`ci` / `build` / `chore`)

## 🛡️ Checklist de Seguridad

- [ ] No incluye secretos (API keys, tokens, contraseñas) en código, logs ni tests; los del backend viven en Vault.
- [ ] Las entradas nuevas se validan en el backend (esquemas Zod de `@crystaltides/shared`).
- [ ] Ninguna ruta nueva queda expuesta sin autenticación ni rate limit.
- [ ] Los errores 500 no devuelven `error.message` ni stack traces.

## ✅ Checklist de Calidad

- [ ] `pnpm --filter <paquete> lint` y `pnpm --filter <paquete> test` pasan en los paquetes tocados.
- [ ] Hay tests para el comportamiento nuevo o corregido.
- [ ] Ninguna función supera la complejidad cognitiva 15.
- [ ] Los textos de UI nuevos van por i18n con versión `es` y `en` simétrica.
- [ ] Si toca un submódulo (launcher, plugin, mods, bot, game-bridge), su PR está en el repo del submódulo y aquí solo cambia el puntero.
- [ ] Sigue las [guías de seguridad](https://github.com/UltraXn/CrystalTidesSMP-Project/blob/main/docs/operations/SECURITY.md).

## 📸 Capturas de Pantalla (si aplica)

<!-- Imágenes o GIFs si hay cambios visuales -->
