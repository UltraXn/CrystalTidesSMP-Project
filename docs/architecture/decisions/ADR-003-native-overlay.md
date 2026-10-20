# ADR-003: [P4] Overlay nativo en Rust con Dear ImGui dentro del proceso del juego

- **Estado:** aceptado (2026-10-19): no se construye el overlay nativo; evaluación del P4 del antiguo `TODO.md` (archivado en `docs/archive/AUDITORIA_TODO_2026-10.md`)
- **Numeración:** continúa la de las decisiones del vault de Obsidian (`40 - Projects/CrystalTidesSMP/Decisions/`: ADR-001 afinidad de CPU, ADR-002 encapsulación de servicios)
- **Fecha:** 2026-10-19
- **Sustituye en parte a:** la Fase 2 de [`GAME_BRIDGE_DEEP_RESEARCH.md`](../../research/GAME_BRIDGE_DEEP_RESEARCH.md)
  (hook de `wglSwapBuffers` con MinHook y panel ImGui con Shift+Tab)

## Contexto

El P4 propone inyectar código nativo en Rust en la JVM del cliente para engancharse al bucle de
render de LWJGL/OpenGL y dibujar HUDs y overlays con Dear ImGui, "sin impacto en el GC de Java".

Lo que ya existe y condiciona la decisión:

| Pieza                                                           | Qué hace hoy                                                                                                                                    |
| :-------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/game-bridge` (Java agent + `native-core` en Rust por JNI) | IPC con el launcher, telemetría de GC/heap, `FrameStats` sin asignaciones; `interop.rs` es un stub experimental GL→DXGI (`CT_EXP_DX12_INTEROP`) |
| `ct-agent.dll` (JVMTI en C, launcher-lite)                      | Prioridades de hilos, resolución del timer, CPU sets y prioridad GPU                                                                            |
| `mods/crystaltides-boost`                                       | Mixins en 1.21.x y 26.x (Fabric y NeoForge); ya llama a `recordFrameStart` en cada frame y tiene `DebugStatsMixin`                              |

Datos de plataforma verificados al portar Boost a 26.x (ver `ctbench/HANDOFF.md`): 26.2 añade un
backend **Vulkan** opcional y 26.3 sustituye **GLFW por SDL** (con `com.mojang.renderpearl`).

## Decisión propuesta

**No construir el overlay nativo inyectado.** Repartir lo que pedía en tres sitios que ya existen:

1. **HUD dentro del juego** (FPS, frametime, avisos del Crash Doctor, misiones, tienda): en el mod
   `crystaltides-boost`, dibujado con la API de GUI del propio Minecraft desde un mixin al final
   del frame, sin asignaciones por frame (el patrón de `FrameStats`).
2. **Información fuera del juego** (estado del servidor, telemetría con el juego congelado): una
   ventana overlay del launcher Tauri, siempre encima, alimentada por el IPC que ya existe.
3. **Código nativo solo para lo que Java no puede hacer**: lo que ya hace `ct-agent`.

## Por qué

**El renderer se está moviendo.** Un hook de `wglSwapBuffers` solo cubre OpenGL en Windows. Con
Vulkan en 26.2 hay que enganchar además `vkQueuePresentKHR`, con otro backend de ImGui, y con SDL
en 26.3 cambia el manejo de input y de ventana. Serían tres overlays que mantener por plataforma
(Windows, Linux, macOS), justo cuando el motor cambia cada versión. La GUI del juego, en cambio,
funciona igual sobre OpenGL y Vulkan porque usa la abstracción de Mojang, y Boost ya resuelve las
diferencias entre versiones con Stonecutter.

**El estado de OpenGL es compartido.** Dibujar ImGui en el contexto del juego obliga a guardar y
restaurar todo el estado de GL en cada frame. Sodium e Iris asumen ese estado; un fallo se ve como
corrupción visual o crashes difíciles de atribuir, y el Crash Doctor los clasificaría mal.

**La ventaja de "cero GC" no compensa.** Un HUD en Java que no asigna memoria por frame no genera
trabajo para el GC; `FrameStats` ya lo demuestra. Con Java 25 y G1/ZGC el coste es despreciable
frente al de mantener código nativo.

**Riesgo de distribución.** Una DLL que intercepta la presentación de frames es exactamente el
patrón de los clientes de trampas y de lo que vigilan los antivirus. `ct-agent.dll` ya está en ese
terreno; añadir _detours_ sube la probabilidad de falsos positivos para todos los jugadores.

**El overlay de fuera del juego cubre el caso que solo parecía nativo.** Si el hilo de render se
congela, un hook de `SwapBuffers` tampoco dibuja nada, porque esa función deja de llamarse. Una
ventana del launcher sí sigue respondiendo. Su límite es la pantalla completa exclusiva; con
ventana sin bordes, el modo habitual, funciona.

## Alternativas descartadas

| Opción                                                   | Por qué no                                                                           |
| :------------------------------------------------------- | :----------------------------------------------------------------------------------- |
| Hook `wglSwapBuffers` + ImGui OpenGL3 (estudio anterior) | Solo OpenGL/Windows; se rompe con Vulkan y SDL; estado GL compartido con Sodium/Iris |
| `imgui-java` (JNI) dentro de la JVM                      | Mismo problema de backend gráfico; añade binarios nativos por plataforma             |
| Hook de Vulkan además del de GL                          | Duplica el trabajo y el riesgo sin cubrir macOS                                      |

## Consecuencias

- Las misiones y la tienda en el juego se diseñan como pantallas del mod, con i18n y estilo del
  juego, no como un panel ImGui.
- `GAME_BRIDGE_DEEP_RESEARCH.md` queda vigente en lo de IPC y telemetría, no en la Fase 2.
- Reabrir esta decisión solo si aparece una necesidad concreta que ni el mod ni el launcher
  cubran. En ese caso: un _spike_ acotado de una semana, solo Windows + OpenGL, con criterios de
  abandono definidos de antemano (corrupción con Sodium/Iris, falsos positivos de antivirus).

## Hallazgo relacionado: el puente GL→DXGI (`interop.rs`)

El stub `CT_EXP_DX12_INTEROP` busca que OpenGL presente por una swapchain DXGI _flip model_
(Independent Flip, MPO). El controlador de NVIDIA ya ofrece eso sin código: la opción
"Vulkan/OpenGL present method → Prefer layered on DXGI Swapchain". **Antes de seguir con el
puente**, medir con PresentMon en el PC de pruebas (RTX 3080 Ti) si el modo de presentación ya es
_Hardware: Independent Flip_ con esa opción activada. Si lo es, el puente sobra en NVIDIA y su coste
(otro hook de la presentación) no se justifica.
